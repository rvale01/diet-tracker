// Places: things to do in London and places to see in the world. Categories, regions and the starter ideas added once
// on first load (src/App.tsx). Shared with the Claude connector, so no browser-only code here.
import type { Place } from './types.js';

export type PlaceList = Place['list'];
export interface Category { id: string; label: string; emoji: string }

export const LONDON_CATEGORIES: Category[] = [
  { id: 'sights', label: 'Sights', emoji: '🏰' },
  { id: 'music', label: 'Opera & music', emoji: '🎻' },
  { id: 'culture', label: 'Culture', emoji: '🏛️' },
  { id: 'food', label: 'Food', emoji: '🍽️' },
  { id: 'coffee', label: 'Coffee', emoji: '☕' },
  { id: 'shopping', label: 'Shopping & markets', emoji: '🛍️' },
  { id: 'outdoors', label: 'Outdoors', emoji: '🌳' },
  { id: 'experience', label: 'Experiences', emoji: '✨' },
  { id: 'daytrip', label: 'Day trips', emoji: '🚆' },
];
export const WORLD_CATEGORIES: Category[] = [
  { id: 'city', label: 'Cities', emoji: '🏙️' },
  { id: 'culture', label: 'Culture & music', emoji: '🎭' },
  { id: 'nature', label: 'Nature', emoji: '🏔️' },
  { id: 'adventure', label: 'Adventures', emoji: '🥊' },
  { id: 'beach', label: 'Beaches', emoji: '🏝️' },
];
export const REGIONS = ['Europe', 'Asia', 'Americas', 'Africa & Middle East', 'Oceania'];

export const categoriesOf = (list: PlaceList) => (list === 'london' ? LONDON_CATEGORIES : WORLD_CATEGORIES);
export const categoryOf = (list: PlaceList, id: string): Category =>
  categoriesOf(list).find((c) => c.id === id) ?? { id, label: id || 'Other', emoji: '📍' };

/** The link if it is a plain https address, else null (links come from chats and screenshots). */
export function safeLink(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!/^https:\/\/[^\s]+$/i.test(s) || s.length > 500) return null;
  try { return new URL(s).protocol === 'https:' ? s : null; } catch { return null; }
}

/** A Google Maps search for the place. */
export function mapsUrl(p: Pick<Place, 'list' | 'title' | 'where'>): string {
  const q = [p.title, p.where, p.list === 'london' ? 'London' : ''].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

type Idea = [id: string, category: string, title: string, where: string, note: string];
type WorldIdea = [id: string, category: string, title: string, where: string, flag: string, region: string, note: string];

const LONDON: Idea[] = [
  ['ldn-roh', 'music', 'An opera at the Royal Opera House', 'Covent Garden', 'Opera or ballet; the amphitheatre seats are the affordable way in, and the backstage tour is worth doing once.'],
  ['ldn-wigmore', 'music', 'Lunchtime concert at Wigmore Hall', 'Marylebone', 'Chamber music at 1pm, usually around £18. One of the best-sounding small halls in the world.'],
  ['ldn-proms', 'music', 'A night at the BBC Proms', 'Royal Albert Hall', 'July to September. Cheap standing tickets on the day, and the Last Night if you can get in.'],
  ['ldn-evensong', 'music', 'Choral Evensong', "St Paul's or Westminster Abbey", 'Free, sung most evenings: a cathedral choir for nothing.'],
  ['ldn-eno', 'music', 'English National Opera', 'London Coliseum', 'Opera sung in English, often cheaper than Covent Garden.'],
  ['ldn-candlelight', 'music', 'Candlelit concert', 'St Martin-in-the-Fields', 'Baroque by candlelight in the church on Trafalgar Square.'],
  ['ldn-hollandpark', 'music', 'Opera Holland Park', 'Kensington', 'Summer opera under a canopy in the park.'],
  ['ldn-ronnies', 'music', "Jazz at Ronnie Scott's", 'Soho', 'The late show is the fun one.'],
  ['ldn-soane', 'culture', "Sir John Soane's Museum", 'Holborn', 'A house crammed with treasures, mirrors and hidden panels. Free.'],
  ['ldn-wallace', 'culture', 'The Wallace Collection', 'Marylebone', "Free. Fragonard's The Swing and a glass-roofed courtyard café."],
  ['ldn-leighton', 'culture', 'Leighton House', 'Holland Park', "A Victorian artist's house with a golden, tiled Arab Hall."],
  ['ldn-severs', 'culture', "Dennis Severs' House", 'Spitalfields', 'A silent, candlelit time capsule of a house.'],
  ['ldn-paintedhall', 'culture', 'The Painted Hall', 'Greenwich', "Called Britain's Sistine Chapel. Pair it with the Observatory."],
  ['ldn-globe', 'culture', "A play at Shakespeare's Globe", 'Bankside', 'Stand in the yard for a few pounds, or book a seat.'],
  ['ldn-vandalate', 'culture', 'A V&A late opening', 'South Kensington', 'Music, talks and the museum after dark.'],
  ['ldn-camille', 'food', 'Camille', 'Borough Market', "Time Out's best London restaurant of 2026."],
  ['ldn-bouchon', 'food', 'Bouchon Racine', 'Farringdon', 'Named the best restaurant in the UK at the 2026 National Restaurant Awards.'],
  ['ldn-stjohn', 'food', 'St. JOHN', 'Smithfield', 'The nose-to-tail classic. Finish with the Eccles cake.'],
  ['ldn-ikoyi', 'food', 'Ikoyi', 'Strand', "London's only entry in the World's 50 Best 2026. A big-occasion splurge."],
  ['ldn-tiella', 'food', 'Tiella', 'Bethnal Green', "Regional Italian; topped Time Out's best new openings in spring 2026."],
  ['ldn-masterwei', 'food', 'Master Wei', 'Bloomsbury', 'Hand-pulled biang biang noodles.'],
  ['ldn-dishoom', 'food', 'Breakfast at Dishoom', 'Covent Garden', 'Bacon naan and bottomless chai.'],
  ['ldn-tea', 'food', 'Proper afternoon tea', "The Ritz or Fortnum & Mason", 'Dress up for it.'],
  ['ldn-borough', 'food', 'Graze Borough Market', 'London Bridge', 'Go hungry, on a weekday morning before the crowds.'],
  ['ldn-prufrock', 'coffee', 'Prufrock', 'Leather Lane', 'One of the cafés that built London specialty coffee.'],
  ['ldn-catalyst', 'coffee', 'Catalyst', 'Holborn', 'Named among the best coffee shops in the UK for 2026.'],
  ['ldn-calico', 'coffee', 'Calico', 'Pimlico', 'On the UK best coffee shops list for 2026.'],
  ['ldn-moonstruck', 'coffee', 'Moonstruck', 'Stockwell', 'On the UK best coffee shops list for 2026.'],
  ['ldn-rosslyn', 'coffee', 'Rosslyn', 'City of London', "Named England's top spot in Europe's 100 best coffee shops."],
  ['ldn-monmouth', 'coffee', 'Monmouth Coffee', 'Borough', 'Going since 1978; the queue moves fast.'],
  ['ldn-baritalia', 'coffee', 'Bar Italia', 'Soho', 'Open late since 1949. An espresso at the counter, Italian style.'],
  ['ldn-climpson', 'coffee', 'Climpson & Sons', 'Broadway Market', 'Make it a Saturday, with the market.'],
  ['ldn-skygarden', 'outdoors', 'Sky Garden at sunset', 'City of London', 'Free, but book a slot ahead.'],
  ['ldn-kew', 'outdoors', 'Kew Gardens', 'Richmond', 'The Victorian glasshouses; the light trail at Christmas.'],
  ['ldn-hampstead', 'outdoors', 'Hampstead Heath and Kenwood', 'Hampstead', "The view from Parliament Hill, then Kenwood's Vermeer."],
  ['ldn-richmond', 'outdoors', 'Deer in Richmond Park', 'Richmond', 'Early morning in autumn, from a respectful distance.'],
  ['ldn-canal', 'outdoors', "Regent's Canal walk", 'Little Venice to Camden', 'Flat, pretty and about an hour.'],
  ['ldn-columbia', 'outdoors', 'Columbia Road Flower Market', 'Bethnal Green', 'Sunday mornings; bargains at closing time.'],
  ['ldn-primrose', 'outdoors', 'Sunset on Primrose Hill', "Regent's Park", 'Bring something to drink.'],
  ['ldn-keys', 'experience', 'The Ceremony of the Keys', 'Tower of London', 'The nightly locking of the Tower, done for 700 years. Book through Historic Royal Palaces, well ahead.'],
  ['ldn-openhouse', 'experience', 'Open House London', 'All over London', 'One September weekend when buildings that are usually closed open their doors for free.'],
  ['ldn-techweek', 'experience', 'London Tech Week', "King's Cross", 'Every June: talks, parties and people to meet.'],
  ['ldn-uberboat', 'experience', 'The river boat at sunset', 'Thames', 'Westminster to Greenwich on the river bus, on an Oyster card.'],
  ['ldn-comedy', 'experience', 'Stand-up at the Comedy Store', 'Piccadilly', 'The improv nights are the best.'],
  ['ldn-glyndebourne', 'daytrip', 'Glyndebourne', 'East Sussex', 'Opera and a picnic in the gardens. The 2027 Festival runs 20 May to 29 August; public booking opens 28 February 2027.'],
  ['ldn-bath', 'daytrip', 'Bath', 'Somerset', 'The Roman Baths, then the rooftop pool at Thermae Spa.'],
  ['ldn-oxford', 'daytrip', 'Oxford', 'Oxfordshire', 'The Bodleian, and Evensong in a college chapel.'],
  ['ldn-cambridge', 'daytrip', 'Punting in Cambridge', 'Cambridgeshire', 'Someone else can do the punting.'],
  ['ldn-sevensisters', 'daytrip', 'The Seven Sisters cliffs', 'East Sussex', 'The view from Birling Gap.'],
  ['ldn-whitstable', 'daytrip', 'Oysters in Whitstable', 'Kent', 'Seafront oysters and a sunset.'],
];

/** Added in version 2: the London classics, so places already visited can be ticked off. */
const LONDON_CLASSICS: Idea[] = [
  ['ldn-tower', 'sights', 'The Tower of London and the Crown Jewels', 'Tower Hill', 'Join a Yeoman Warder tour; go at opening for a short queue at the jewels.'],
  ['ldn-towerbridge', 'sights', "Tower Bridge's glass floor", 'Tower Bridge', 'Walk over the river 42 metres up.'],
  ['ldn-westminster', 'sights', 'Westminster Abbey', 'Westminster', 'Coronations since 1066.'],
  ['ldn-parliament', 'sights', 'The Houses of Parliament and Big Ben', 'Westminster', 'A guided tour inside, or watch a debate from the gallery.'],
  ['ldn-stpauls', 'sights', "St Paul's Cathedral", 'City of London', 'The Whispering Gallery, if you fancy the stairs.'],
  ['ldn-buckingham', 'sights', 'Buckingham Palace State Rooms', "St James's", 'Open in the summer only.'],
  ['ldn-guards', 'sights', 'Changing of the Guard', 'Buckingham Palace', 'Get there early for a spot at the railings.'],
  ['ldn-eye', 'sights', 'The London Eye', 'South Bank', 'Go at sunset.'],
  ['ldn-shard', 'sights', 'The View from The Shard', 'London Bridge', 'The highest view in London.'],
  ['ldn-greenwich', 'sights', 'Cutty Sark and the Royal Observatory', 'Greenwich', 'Stand on the Prime Meridian.'],
  ['ldn-britishmuseum', 'culture', 'The British Museum', 'Bloomsbury', 'Free. The Rosetta Stone and the Parthenon sculptures.'],
  ['ldn-nationalgallery', 'culture', 'The National Gallery', 'Trafalgar Square', "Free. Van Gogh's Sunflowers."],
  ['ldn-npg', 'culture', 'The National Portrait Gallery', 'Trafalgar Square', 'Free, next door to the National Gallery.'],
  ['ldn-nhm', 'culture', 'The Natural History Museum', 'South Kensington', 'Free. The blue whale in Hintze Hall.'],
  ['ldn-tatebritain', 'culture', 'Tate Britain', 'Pimlico', 'Free. The Turner galleries.'],
  ['ldn-churchill', 'culture', 'Churchill War Rooms', 'Westminster', 'The bunker where the war was run.'],
  ['ldn-ra', 'culture', 'The Royal Academy Summer Exhibition', 'Piccadilly', 'June to August.'],
  ['ldn-docklands', 'culture', 'Museum of London Docklands', 'Canary Wharf', 'Free. The story of the river and the docks.'],
  ['ldn-designmuseum', 'culture', 'The Design Museum', 'Kensington', 'Under a swooping concrete roof.'],
  ['ldn-westend', 'music', 'A West End musical', 'Theatreland', 'The TKTS booth in Leicester Square has same-day deals.'],
  ['ldn-chinatown', 'food', 'Chinatown', 'Soho', 'Dim sum, bubble tea and the gates on Gerrard Street.'],
  ['ldn-beigel', 'food', 'Beigel Bake', 'Brick Lane', 'Salt beef bagel, open around the clock.'],
  ['ldn-mercato', 'food', 'Mercato Metropolitano', 'Elephant & Castle', 'A big indoor food market.'],
  ['ldn-sketch', 'food', 'Afternoon tea at Sketch', 'Mayfair', 'For the rooms as much as the cakes.'],
  ['ldn-liberty', 'shopping', 'Liberty', 'Carnaby', 'The Tudor-style department store.'],
  ['ldn-harrods', 'shopping', 'The Harrods food halls', 'Knightsbridge', 'Look, then maybe buy one thing.'],
  ['ldn-selfridges', 'shopping', 'Selfridges', 'Oxford Street', 'The window displays at Christmas.'],
  ['ldn-portobello', 'shopping', 'Portobello Road Market', 'Notting Hill', 'Saturdays for the antiques.'],
  ['ldn-camden', 'shopping', 'Camden Market', 'Camden', 'Street food and vintage by the canal lock.'],
  ['ldn-spitalfields', 'shopping', 'Old Spitalfields Market', 'Spitalfields', 'Makers and vintage under a Victorian roof.'],
  ['ldn-leadenhall', 'shopping', 'Leadenhall Market', 'City of London', 'A painted Victorian arcade.'],
  ['ldn-coaldrops', 'shopping', 'Coal Drops Yard', "King's Cross", 'Shops in old coal sheds, by the canal.'],
  ['ldn-hydepark', 'outdoors', 'Hyde Park and the Serpentine', 'Hyde Park', 'Winter Wonderland from late November.'],
  ['ldn-kyoto', 'outdoors', 'The Kyoto Garden', 'Holland Park', 'A Japanese garden, with peacocks.'],
  ['ldn-stjames', 'outdoors', "The pelicans in St James's Park", "St James's", 'With Buckingham Palace at the end of the lake.'],
  ['ldn-crossrail', 'outdoors', 'Crossrail Place Roof Garden', 'Canary Wharf', 'Free, under a timber lattice roof.'],
  ['ldn-battersea', 'outdoors', 'Battersea Power Station', 'Battersea', 'Lift 109 up the chimney, then the riverside.'],
  ['ldn-southbank', 'outdoors', 'The South Bank walk', 'Westminster to Tower Bridge', 'The classic riverside walk, with the Christmas market in winter.'],
  ['ldn-cablecar', 'experience', 'The cable car over the Thames', 'Greenwich Peninsula', 'Ten minutes over the river.'],
  ['ldn-somerset', 'experience', 'Skating at Somerset House', 'Strand', 'Winter only.'],
  ['ldn-hamptoncourt', 'daytrip', 'Hampton Court Palace', 'Richmond upon Thames', "Henry VIII's palace and the maze."],
  ['ldn-wbstudio', 'daytrip', 'The Warner Bros. Studio Tour', 'Leavesden', 'The Making of Harry Potter.'],
];

const WORLD: WorldIdea[] = [
  ['w-vienna', 'culture', 'Vienna', 'Austria', '🇦🇹', 'Europe', 'Standing places at the State Opera, and a slow morning in a coffee house.'],
  ['w-salzburg', 'culture', 'Salzburg', 'Austria', '🇦🇹', 'Europe', "Mozart's city, at its best during the summer festival."],
  ['w-prague', 'culture', 'Prague', 'Czechia', '🇨🇿', 'Europe', "The Estates Theatre, where Don Giovanni premiered."],
  ['w-verona', 'culture', 'Opera at the Arena di Verona', 'Italy', '🇮🇹', 'Europe', 'Opera under the stars in a Roman amphitheatre (summer).'],
  ['w-scala', 'culture', 'A night at La Scala', 'Milan, Italy', '🇮🇹', 'Europe', 'The opera house every opera lover should sit in once.'],
  ['w-paris', 'city', 'Paris', 'France', '🇫🇷', 'Europe', 'The Palais Garnier, and coffee in Saint-Germain.'],
  ['w-budapest', 'city', 'Budapest', 'Hungary', '🇭🇺', 'Europe', 'Thermal baths by day, the opera house by night.'],
  ['w-lisbon', 'city', 'Lisbon and Porto', 'Portugal', '🇵🇹', 'Europe', 'Fado, pastéis de nata and the train along the Douro.'],
  ['w-copenhagen', 'city', 'Copenhagen', 'Denmark', '🇩🇰', 'Europe', 'Design, bikes and some of the best restaurants in Europe.'],
  ['w-iceland', 'nature', 'Northern lights in Iceland', 'Iceland', '🇮🇸', 'Europe', 'September to March, with a hot spring after.'],
  ['w-fjords', 'nature', 'The Norwegian fjords', 'Norway', '🇳🇴', 'Europe', 'By boat or the Flåm railway.'],
  ['w-glacier', 'nature', 'The Glacier Express', 'Switzerland', '🇨🇭', 'Europe', 'Eight hours of Alps through a panoramic window.'],
  ['w-greece', 'beach', 'The Greek islands', 'Greece', '🇬🇷', 'Europe', 'Milos or Naxos for something calmer than Santorini.'],
  ['w-okinawa', 'adventure', 'Okinawa, where karate began', 'Japan', '🇯🇵', 'Asia', 'Train at a local dojo and visit the Karate Kaikan.'],
  ['w-kyoto', 'culture', 'Kyoto and Tokyo', 'Japan', '🇯🇵', 'Asia', 'Temples and tea in Kyoto, neon and kissaten coffee in Tokyo.'],
  ['w-muaythai', 'adventure', 'A Muay Thai camp', 'Thailand', '🇹🇭', 'Asia', 'A week of training in Chiang Mai or Phuket, then fight night at a Bangkok stadium.'],
  ['w-seoul', 'city', 'Seoul', 'South Korea', '🇰🇷', 'Asia', 'Street food, palaces and very good cafés.'],
  ['w-singapore', 'city', 'Singapore', 'Singapore', '🇸🇬', 'Asia', 'Hawker centres and Gardens by the Bay at night.'],
  ['w-vietnam', 'city', 'Hanoi and Hoi An', 'Vietnam', '🇻🇳', 'Asia', 'Egg coffee in Hanoi, lanterns in Hoi An.'],
  ['w-maldives', 'beach', 'The Maldives', 'Maldives', '🇲🇻', 'Asia', 'An overwater villa, once in a lifetime.'],
  ['w-nyc', 'city', 'New York', 'United States', '🇺🇸', 'Americas', 'The Met Opera at Lincoln Center, and a tech meetup or two.'],
  ['w-sf', 'city', 'San Francisco and Silicon Valley', 'United States', '🇺🇸', 'Americas', 'A pilgrimage for anyone in tech.'],
  ['w-colon', 'culture', 'Teatro Colón', 'Buenos Aires, Argentina', '🇦🇷', 'Americas', 'One of the great opera houses, then tango in San Telmo.'],
  ['w-patagonia', 'nature', 'Patagonia', 'Argentina and Chile', '🇨🇱', 'Americas', 'Glaciers, peaks and huge skies.'],
  ['w-machu', 'nature', 'Machu Picchu', 'Peru', '🇵🇪', 'Americas', 'The train to Aguas Calientes makes it easy.'],
  ['w-mexico', 'city', 'Mexico City', 'Mexico', '🇲🇽', 'Americas', 'Tacos, museums and Frida Kahlo’s house.'],
  ['w-costarica', 'nature', 'Costa Rica', 'Costa Rica', '🇨🇷', 'Americas', 'Cloud forests, volcanoes and sloths.'],
  ['w-marrakech', 'city', 'Marrakech', 'Morocco', '🇲🇦', 'Africa & Middle East', 'Riads, souks and a night in the desert.'],
  ['w-cappadocia', 'adventure', 'Balloons over Cappadocia', 'Türkiye', '🇹🇷', 'Africa & Middle East', 'A hot-air balloon at sunrise.'],
  ['w-petra', 'culture', 'Petra and Wadi Rum', 'Jordan', '🇯🇴', 'Africa & Middle East', 'The Treasury by candlelight, then a night under desert stars.'],
  ['w-safari', 'nature', 'A safari in the Masai Mara', 'Kenya', '🇰🇪', 'Africa & Middle East', 'The great migration, July to October.'],
  ['w-capetown', 'city', 'Cape Town', 'South Africa', '🇿🇦', 'Africa & Middle East', 'Table Mountain, penguins and the winelands.'],
  ['w-egypt', 'culture', 'The pyramids and the Nile', 'Egypt', '🇪🇬', 'Africa & Middle East', 'Giza, then a cruise to Luxor.'],
  ['w-melbourne', 'city', 'Melbourne', 'Australia', '🇦🇺', 'Oceania', 'Possibly the best coffee city in the world.'],
  ['w-sydney', 'culture', 'An opera at the Sydney Opera House', 'Australia', '🇦🇺', 'Oceania', 'See it from the inside.'],
  ['w-nz', 'nature', 'Milford Sound', 'New Zealand', '🇳🇿', 'Oceania', 'Fiords, waterfalls and the road there.'],
];

/** Bump when ideas are added; first load adds the ideas newer than the version already added. */
export const PLACES_VERSION = 2;

/** Ideas added on first load, and again whenever PLACES_VERSION grows (only the new ones). Ids are fixed, so nothing is added twice. */
export function starterPlaces(since = 0, now = Date.now()): Place[] {
  const london = (ideas: Idea[]) => ideas.map(([id, category, title, where, note], i): Place => ({ id, list: 'london', category, title, where, note, createdAt: now - i }));
  return [
    ...(since < 1 ? london(LONDON) : []),
    ...(since < 1 ? WORLD.map(([id, category, title, where, flag, region, note], i): Place => ({ id, list: 'world', category, title, where, flag, region, note, createdAt: now - i })) : []),
    ...(since < 2 ? london(LONDON_CLASSICS).map((p) => ({ ...p, createdAt: p.createdAt - 1000 })) : []),
  ];
}
