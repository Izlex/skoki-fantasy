export interface Country {
  name: string;
  flag: string;
  jumpers: string[];
}

/** Full list of jumpers from the official national squads, grouped by country. */
export const COUNTRIES: Country[] = [
  { name: 'Austria', flag: '🇦🇹', jumpers: ['Clemens Aigner', 'Stephan Embacher', 'Lukas Haagen', 'Jan Hoerl', 'Stefan Kraft', 'Maximilian Ortner', 'Jonas Schuster', 'Julian Smid', 'Simon Steinberger', 'Daniel Tschofenig'] },
  { name: 'Bułgaria', flag: '🇧🇬', jumpers: ['Wladimir Zografski'] },
  { name: 'Czechy', flag: '🇨🇿', jumpers: ['Roman Koudelka'] },
  { name: 'Estonia', flag: '🇪🇪', jumpers: ['Artti Aigro', 'Kaimar Vagul'] },
  { name: 'Finlandia', flag: '🇫🇮', jumpers: ['Antti Aalto', 'Niko Kytosaho', 'Jarkko Maatta', 'Eetu Nousiainen', 'Vilho Palosaari', 'Kasperi Valto'] },
  { name: 'Francja', flag: '🇫🇷', jumpers: ['Jules Chervet', 'Valentin Foubert', 'Enzo Milesi'] },
  { name: 'Japonia', flag: '🇯🇵', jumpers: ['Ryoyu Kobayashi', 'Tomofumi Naito', 'Naoki Nakamura', 'Ren Nikaido', 'Yuto Nakamura', 'Yukiya Sato'] },
  { name: 'Kazachstan', flag: '🇰🇿', jumpers: ['Ilia Mizernykh', 'Danil Wasiliew'] },
  { name: 'Niemcy', flag: '🇩🇪', jumpers: ['Ben Bayer', 'Karl Geiger', 'Felix Hoffmann', 'Pius Paschke', 'Philipp Raimund', 'Luca Roth', 'Constantin Schmid', 'Max Unglaube', 'Andreas Wellinger'] },
  { name: 'Norwegia', flag: '🇳🇴', jumpers: ['Johann Andre Forfang', 'Halvor Egner Granerud', 'Bendik Jakobsen Heggli', 'Isak Andreas Langmo', 'Marius Lindvik', 'Benjamin Oestvold', 'Robin Pedersen', 'Kristoffer Eriksen Sundal'] },
  { name: 'Polska', flag: '🇵🇱', jumpers: ['Klemens Joniak', 'Maciej Kot', 'Dawid Kubacki', 'Kacper Tomasiak', 'Paweł Wąsek', 'Jakub Wolny', 'Aleksander Zniszczoł', 'Piotr Żyła'] },
  { name: 'Słowacja', flag: '🇸🇰', jumpers: ['Hektor Kapustik'] },
  { name: 'Słowenia', flag: '🇸🇮', jumpers: ['Enej Faletic', 'Ziga Jancar', 'Ziga Jelar', 'Lovro Kos', 'Anze Lanisek', 'Rok Oblak', 'Domen Prevc', 'Timi Zajc'] },
  { name: 'Szwajcaria', flag: '🇨🇭', jumpers: ['Simon Ammann', 'Gregor Deschwanden', 'Sandro Hauswirth', 'Remo Imhof', 'Juri Kesseli', 'Killian Peier', 'Felix Trunz'] },
  { name: 'Turcja', flag: '🇹🇷', jumpers: ['Fatih Arda Ipcioglu'] },
  { name: 'Ukraina', flag: '🇺🇦', jumpers: ['Witalij Kaliniczenko', 'Jewhen Marusiak'] },
  { name: 'USA', flag: '🇺🇸', jumpers: ['Kevin Bickner', 'Jason Colby', 'Tate Frantz', 'Henry Loher'] },
  { name: 'Włochy', flag: '🇮🇹', jumpers: ['Giovanni Bresadola', 'Francisco Cecon', 'Alex Insam'] },
];

export const ALL_JUMPERS: string[] = COUNTRIES.flatMap((c) => c.jumpers);

const FLAG_BY_JUMPER: Record<string, string> = Object.fromEntries(
  COUNTRIES.flatMap((c) => c.jumpers.map((j) => [j, c.flag] as const)),
);

/** Flag emoji for a jumper, or '' for names added by hand. */
export function flagFor(jumper: string): string {
  return FLAG_BY_JUMPER[jumper] ?? '';
}
