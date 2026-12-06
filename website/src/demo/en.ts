import type { ChatContent } from './script';

export const content: ChatContent = {
    chrome: {
        composer: 'Ask about colour, type or light',
        followUps: 'Ask next',
        thinking: 'Thinking',
        note: 'A sample conversation. The answers were written in advance.',
        threads: 'Conversations',
        tryAnother: 'Open another conversation'
    },
    threads: [
        {
            id: 'colour',
            title: 'A Great Wave palette',
            opening: [
                {
                    ask: 'I’m building a website for a small ceramics studio. Their glazes are mostly blues and creams. Can you pull a colour palette from Hokusai’s The Great Wave?',
                    answer: [
                        { kind: 'p', text: 'Good choice for blue glazes. **The Great Wave off Kanagawa** was printed around 1831 as part of Hokusai’s series Thirty-six Views of Mount Fuji, and it is one of the first famous Japanese prints to lean on **Prussian blue**, a synthetic pigment that had only recently become cheap enough to import in quantity. Printers paired it with indigo, so the wave carries two blues: a dense, slightly green-black one in the deepest troughs and a cleaner, brighter one where the water thins out toward the foam. That split maps neatly onto a studio site, where you usually want one blue for text and structure and another for things people click.' },
                        { kind: 'p', text: 'The values below were picked by eye from a museum scan, so treat them as a starting point and check them against your own reference. Impressions of the print differ, and the paper in most surviving copies has warmed to a soft cream over nearly two centuries.' },
                        { kind: 'table', head: ['Swatch', 'Name', 'Where it sits in the print', 'Role on the site', 'On spray', 'On deep wave'], rows: [
                            ['[swatch:#1B3A5C]', 'Deep wave', 'The darkest troughs and the claw-like crest', 'Body text, header, footer', '10.2 : 1', 'Same colour'],
                            ['[swatch:#3E6A8F]', 'Wave', 'The lighter inner face of the big wave', 'Links and buttons', '5.0 : 1', '2.0 : 1'],
                            ['[swatch:#F4F0E6]', 'Spray', 'The foam and the snow on Fuji', 'Page background', 'Same colour', '10.2 : 1'],
                            ['[swatch:#E9DDC2]', 'Paper', 'The open sky, now aged to cream', 'Cards and product tiles', '1.2 : 1', '8.6 : 1'],
                            ['[swatch:#C9A96E]', 'Boat', 'The long boats under the wave', 'Prices, small highlights', '2.0 : 1', '5.2 : 1'],
                            ['[swatch:#8A857B]', 'Cloud', 'The grey band at the top of the sky', 'Dividers, small captions', '3.2 : 1', '3.2 : 1']
                        ] },
                        { kind: 'list', items: [
                            'Keep **Spray** as the page and **Deep wave** as the text. They pass comfortably for long reading.',
                            'Use **Boat** only on the dark blue, never as text on cream, where it is too pale to read.',
                            'Photograph the pots on **Paper**. Cream makes a celadon or a shino glaze look warmer and closer to how it looks in the hand.'
                        ] }
                    ]
                },
                {
                    ask: 'Turn that into CSS custom properties I can drop into the stylesheet.',
                    answer: [
                        { kind: 'p', text: 'Here is the palette as a `:root` block, plus a gradient you can put behind the hero image so the page fades from sky into water the way the print does. Every other value refers back to the six base colours, so you can retune one swatch and the rest follows.' },
                        { kind: 'code', lang: 'css', text: ':root {\n  --deep-wave: #1B3A5C;\n  --wave: #3E6A8F;\n  --spray: #F4F0E6;\n  --paper: #E9DDC2;\n  --boat: #C9A96E;\n  --cloud: #8A857B;\n\n  --text: var(--deep-wave);\n  --link: var(--wave);\n  --surface: var(--spray);\n  --tile: var(--paper);\n  --rule: color-mix(in oklab, var(--cloud) 45%, var(--spray));\n  --hero-wash: linear-gradient(180deg, var(--paper) 0%, var(--spray) 34%, color-mix(in oklab, var(--wave) 18%, var(--spray)) 62%, color-mix(in oklab, var(--deep-wave) 70%, var(--wave)) 100%);\n}' },
                        { kind: 'p', text: 'The long `--hero-wash` line is the only part worth tuning by eye. If the bottom edge looks too heavy against the product photos, pull the last stop down from 70% to 55%.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: 'Which pairs are safe for body text and which only for big headings?',
                    answer: [
                        { kind: 'p', text: 'Measured against WCAG 2.2, which asks for 4.5 : 1 for normal text and 3 : 1 for large text (roughly 24 px, or 19 px bold). The deep blue on cream is the only pair you should set a long paragraph in.' },
                        { kind: 'table', head: ['Text', 'Background', 'Ratio', 'Body text', 'Large headings', 'Suggested use'], rows: [
                            ['[swatch:#1B3A5C] Deep wave', '[swatch:#F4F0E6] Spray', '10.2 : 1', '**Yes**', 'Yes', 'All reading text'],
                            ['[swatch:#1B3A5C] Deep wave', '[swatch:#E9DDC2] Paper', '8.6 : 1', '**Yes**', 'Yes', 'Text on product cards'],
                            ['[swatch:#3E6A8F] Wave', '[swatch:#F4F0E6] Spray', '5.0 : 1', 'Yes', 'Yes', 'Links, button labels'],
                            ['[swatch:#3E6A8F] Wave', '[swatch:#E9DDC2] Paper', '4.3 : 1', 'No', 'Yes', 'Headings on cards only'],
                            ['[swatch:#C9A96E] Boat', '[swatch:#1B3A5C] Deep wave', '5.2 : 1', 'Yes', 'Yes', 'Prices in the dark footer'],
                            ['[swatch:#8A857B] Cloud', '[swatch:#F4F0E6] Spray', '3.2 : 1', 'No', 'Yes', 'Captions over 24 px, or none']
                        ] },
                        { kind: 'p', text: 'If you want small grey captions anyway, darken Cloud to about `#6F6A61`. That reaches 4.7 : 1 on Spray and still reads as the same sky grey.' }
                    ]
                },
                {
                    ask: 'Why does the blue look different in every museum’s copy?',
                    answer: [
                        { kind: 'p', text: 'Because there is no single original. The Great Wave is a woodblock print, and the publisher pulled impressions from the same set of carved blocks for years, possibly in the thousands. Each run was inked by hand, so the depth of blue depends on how much pigment the printer brushed onto the block that day and how hard the paper was rubbed. Late impressions also show the wear of the blocks: lines that were crisp in early copies start to break or thicken.' },
                        { kind: 'p', text: 'Time did the rest. Prussian blue holds up well in light, but some of the other colourants are far less stable, and the paper itself yellows. A copy that hung in daylight for a decade will have a warmer sky and a cooler-looking sea than one kept in a drawer. This is why museums show the print for a few months at a time and then rest it in the dark.' },
                        { kind: 'p', text: 'For your site that is good news: there is no correct blue to match. Choose the version that sits best next to the studio’s actual glazes, and photograph a test bowl beside the screen before you commit.' }
                    ]
                },
                {
                    ask: 'Give me a dark mode that still feels like the same print.',
                    answer: [
                        { kind: 'p', text: 'Flip the roles and keep the hues. At night the deep wave becomes the page, the spray becomes the text, and the boat ochre turns into the accent, which keeps the warm-against-cool contrast that makes the print work.' },
                        { kind: 'table', head: ['Role', 'Light mode', 'Dark mode', 'Ratio in dark', 'Note'], rows: [
                            ['Page', '[swatch:#F4F0E6] Spray', '[swatch:#0F1C2C] Night water', 'Background', 'A darker step of Deep wave'],
                            ['Cards', '[swatch:#E9DDC2] Paper', '[swatch:#1B2B3F] Trough', 'Background', 'Lift cards with a lighter blue'],
                            ['Text', '[swatch:#1B3A5C] Deep wave', '[swatch:#EDE6D6] Foam', '13.8 : 1', 'Slightly warm, never pure white'],
                            ['Links', '[swatch:#3E6A8F] Wave', '[swatch:#8DB4D8] Shallow', '7.9 : 1', 'Lighter blue so links stay blue'],
                            ['Accent', '[swatch:#C9A96E] Boat', '[swatch:#D8BC86] Lantern', '9.4 : 1', 'Prices and the basket count']
                        ] },
                        { kind: 'code', lang: 'css', text: '@media (prefers-color-scheme: dark) {\n  :root { --surface: #0F1C2C; --tile: #1B2B3F; --text: #EDE6D6; --link: #8DB4D8; --accent: #D8BC86; }\n}' }
                    ]
                }
            ]
        },
        {
            id: 'type',
            title: 'Setting a poetry book',
            opening: [
                {
                    ask: 'I’m typesetting a small poetry book, about 80 pages. How long should the lines be, and how much leading do I need?',
                    answer: [
                        { kind: 'p', text: 'For prose, the usual target is a measure of **45 to 75 characters** per line, with about 66 as the comfortable middle. Shorter lines make the eye jump back too often; longer ones make it hard to find the start of the next line, and readers start skipping or rereading. Poetry changes the question, because the poet already decided where each line ends. Your job is not to choose a measure for the text but to choose a page wide enough that almost every line fits without being broken.' },
                        { kind: 'p', text: 'So start from the poems. Find the longest few lines in the manuscript, set them at your chosen size, and make the text block just wide enough to hold them. When a line still has to turn over, indent the leftover part noticeably, about 1.5 em, so it cannot be mistaken for a new line. For leading, poetry usually wants a little more air than prose: 10.5 pt type on 14 or 14.5 pt leading is a good first proof for a trim of 5 × 8 inches.' },
                        { kind: 'table', head: ['Setting', 'Prose novel', 'Poetry book', 'Why it differs', 'First proof'], rows: [
                            ['Measure', '60–70 characters', 'Longest line, unbroken', 'Line breaks belong to the poet', '28–30 picas'],
                            ['Type size', '10–11 pt', '10.5–11.5 pt', 'Fewer words per page, more room', '10.5 pt'],
                            ['Leading', '120–130%', '130–140%', 'Lines are read slowly, one by one', '14 pt'],
                            ['Turnover indent', 'Not needed', '1–2 em', 'Shows a broken line is one line', '1.5 em'],
                            ['Stanza space', 'None', 'One full blank line', 'Keeps every line on the grid', '14 pt']
                        ] },
                        { kind: 'p', text: 'Proof two spreads with the hardest poems before you set the rest. A long-lined poem and a poem in short, clipped lines will tell you more than any rule.' }
                    ]
                },
                {
                    ask: 'Compare a few classic typefaces for the poems.',
                    answer: [
                        { kind: 'p', text: 'All of these are old-style or transitional serifs with long histories, and each has open-licence or widely available digital versions. The real difference on the page is colour, meaning how dark and even a block of text looks, and how the italic behaves, since poems lean on italics for titles and epigraphs.' },
                        { kind: 'table', head: ['Typeface', 'Origin', 'Date', 'Contrast', 'On the page', 'Best for'], rows: [
                            ['Jenson', 'Nicolas Jenson, Venice', '1470', 'Low', 'Warm, slightly heavy, very even', 'Dense lyric poems'],
                            ['Bembo', 'Francesco Griffo for Aldus Manutius', '1495', 'Low', 'Light and even, a little reserved', 'Long sequences'],
                            ['Garamond', 'Claude Garamont, Paris', 'c. 1540', 'Medium', 'Elegant, open, economical width', 'Most poetry books'],
                            ['Caslon', 'William Caslon, London', 'c. 1730', 'Medium', 'Sturdy, lively, a little uneven', 'Plain-spoken poems'],
                            ['Baskerville', 'John Baskerville, Birmingham', '1757', 'Higher', 'Crisp and bright, wide letters', 'Short poems, big margins'],
                            ['Bodoni', 'Giambattista Bodoni, Parma', 'c. 1790', 'Very high', 'Glamorous, fragile when small', 'Titles only']
                        ] },
                        { kind: 'p', text: 'For an 80-page book of mixed poems I would proof Garamond first and Bembo second. Both have italics that read well at length, and both are narrow enough to keep long lines from turning over.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: 'Does the same measure rule hold when I read on a wide monitor?',
                    answer: [
                        { kind: 'p', text: 'Yes, and screens break it more often than books do. A reading column is measured in pixels, but comfort depends on characters, and the number of characters per line changes with the text size. Assuming an average character width of about half the font size, which is typical for a sans serif:' },
                        { kind: 'table', head: ['Text size', 'Average character', '700 px column', '900 px column', '1100 px column', 'Prose at 900 px'], rows: [
                            ['16 px', 'about 8 px', '≈ 88 characters', '≈ 113 characters', '≈ 138 characters', 'Too long'],
                            ['18 px', 'about 9 px', '≈ 78 characters', '≈ 100 characters', '≈ 122 characters', 'Long'],
                            ['20 px', 'about 10 px', '≈ 70 characters', '≈ 90 characters', '≈ 110 characters', 'Workable']
                        ] },
                        { kind: 'p', text: 'So a wider column and a larger text size belong together. A wide column is a gift for tables and code, where every extra pixel shows more of a row. For long paragraphs, widen the column only as far as the text size keeps the line near 75 characters, or the eye starts to lose its place on the return sweep.' }
                    ]
                },
                {
                    ask: 'How should I handle stanzas that cross a page break?',
                    answer: [
                        { kind: 'p', text: 'First, keep stanza breaks as exactly one blank line on the same baseline grid as the text, so facing pages line up and the reader can count lines across a spread. If a stanza has to break across pages, try to leave at least two lines at the bottom of one page and two at the top of the next.' },
                        { kind: 'p', text: 'The real trap is a page that ends exactly at a stanza break. The reader turns over and cannot tell whether the white space was a stanza break or the end of the page. Many presses solve this with a small mark at the foot of the page, or by shifting a line so the break falls mid-page. Whatever you choose, use it everywhere in the book.' },
                        { kind: 'code', lang: 'css', text: '.poem { max-inline-size: 30em; font: 10.5pt/14pt "EB Garamond", Garamond, serif; }\n.poem .line { padding-inline-start: 1.5em; text-indent: -1.5em; }\n.poem .stanza { margin-block-end: 14pt; break-inside: avoid-page; }' }
                    ]
                },
                {
                    ask: 'What trim size and paper would you start with?',
                    answer: [
                        { kind: 'p', text: 'Poetry is usually printed narrower than people expect. A **5 × 8 inch** or **5.5 × 8.5 inch** trim is common, and it holds a 28 to 30 pica text block with generous margins. Go to **6 × 9 inches** only if the poet writes in very long lines. Large trims make short poems look stranded on the page.' },
                        { kind: 'list', items: [
                            'Choose an uncoated, cream or natural paper around 80 to 100 gsm. It softens glare and keeps the type looking warm.',
                            'Check show-through. Thin paper lets the poem on the back page ghost through the white space you worked to protect.',
                            'Leave the outside and bottom margins larger than the inside and top ones, so the text block sits slightly high and toward the spine.'
                        ] }
                    ]
                }
            ]
        },
        {
            id: 'light',
            title: 'Vermeer’s window light',
            opening: [
                {
                    ask: 'How did Vermeer paint the light that comes through a window?',
                    answer: [
                        { kind: 'p', text: 'Most of his interiors use the same arrangement: a window on the left, often with leaded panes, letting in soft daylight that falls across one or two figures and a plain wall behind them. Because the source is always visible or implied, every surface in the room can be read as an answer to it. The near side of a jug is bright, the far side turns cool, and the wall gets gradually darker the further it is from the glass. He rarely shows direct sunlight. The light is the even, diffuse kind you get from a northern sky, which is why the rooms look still and even.' },
                        { kind: 'p', text: 'Technically, he built that light in layers. Shadows were laid in thin and dark, sometimes with a cool underlayer, and the lit areas were built up more thickly with light, opaque paint. On the brightest edges he added small separate dots of pale paint, now often called pointillés, which make bread crusts, brass and pearls look as if they catch the light. He also used natural ultramarine, ground from lapis lazuli and more expensive than gold, for blue clothes and also mixed into shadows, which helps explain why his whites never look grey.' },
                        { kind: 'table', head: ['Painting', 'Date', 'Collection', 'Light source', 'Palette', 'Look closely at'], rows: [
                            ['Officer and Laughing Girl', 'c. 1657', 'Frick Collection, New York', 'Open window, left', 'Warm reds, map browns, white wall', 'The officer in near-silhouette'],
                            ['The Milkmaid', 'c. 1660', 'Rijksmuseum, Amsterdam', 'Window, upper left', 'Ultramarine, lead-tin yellow, ochre', 'Dots of light on the bread'],
                            ['Girl Reading a Letter at an Open Window', 'c. 1657–1659', 'Gemäldegalerie Alte Meister, Dresden', 'Open window, left', 'Red curtain, green drape, olive dress', 'Her reflection in the glass'],
                            ['Young Woman with a Water Pitcher', 'c. 1662', 'Metropolitan Museum of Art, New York', 'Window she is opening, left', 'Silver-blue, white linen, brass', 'Blue shadows in the headscarf'],
                            ['Woman Holding a Balance', 'c. 1664', 'National Gallery of Art, Washington', 'Window behind an orange curtain', 'Blue jacket, warm browns, gold', 'The empty scales in the light'],
                            ['The Art of Painting', 'c. 1666–1668', 'Kunsthistorisches Museum, Vienna', 'Hidden window, left, behind a heavy curtain', 'Ultramarine, yellow, black and white tiles', 'Light on the map’s folds']
                        ] }
                    ]
                },
                {
                    ask: 'What makes his shadows look so luminous instead of muddy?',
                    answer: [
                        { kind: 'p', text: 'Mostly colour temperature. A shadow on a whitewashed wall in daylight is not grey: it picks up blue from the sky and warm colour from the floor and nearby objects. Vermeer painted those differences and kept black out of the wall colour. In the Water Pitcher painting, the white headscarf turns blue in shadow, and that blue reads as a colour of its own.' },
                        { kind: 'p', text: 'Edges help too. Where a form turns away from the window, he softened the edge so the light seems to wrap around it, but where an object sits against the bright wall he often kept the contrast high and the edge crisp. Our eyes read that combination as air and distance. Finally, the walls are never empty. Nail holes, faint cracks and small changes in tone give the light something to land on, so even a bare plaster wall carries a gradient from the window across the whole canvas.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: 'Did he really use a camera obscura?',
                    answer: [
                        { kind: 'p', text: 'Nobody knows, and the question has been argued for more than a century. No document mentions one, and the inventory of his house made after his death lists no lenses or optical equipment. The case for it rests on the paintings themselves: highlights that blur into small soft discs, like out-of-focus points in a photograph, foregrounds that look slightly unsharp, and perspectives so consistent that some researchers have reconstructed the room and the projection screen from them.' },
                        { kind: 'p', text: 'The case against is just as reasonable. Painters before him rendered space convincingly with strings, pins and careful measurement, and soft highlights can be painted deliberately. The fairest summary is that he may have looked through a camera obscura at some point, as many of his contemporaries in Delft were interested in optics, but the paintings are built with brushes, layers and decisions no device could make for him.' }
                    ]
                },
                {
                    ask: 'How can I get that light when photographing the studio’s ceramics?',
                    answer: [
                        { kind: 'p', text: 'You can get surprisingly close with one window and two pieces of card. Use a window that does not get direct sun, put the pot at its side so the light rakes across the surface, and turn off every other light in the room. Glazes show their depth when the light comes from the side; light from behind the camera flattens them.' },
                        { kind: 'table', head: ['Setup', 'Light', 'Pot distance', 'Fill', 'Result', 'Good for'], rows: [
                            ['Vermeer side light', 'North window, 90° to the pot', '1–1.5 m', 'White card opposite', 'Soft gradient, gentle shadow', 'Bowls and vases'],
                            ['Deep shadow', 'Same window', '1 m', 'Black card opposite', 'Strong form, dark side', 'Matte stoneware'],
                            ['Glaze shine', 'Window behind the pot, 45°', '1.5 m', 'White card in front', 'Bright rim, glossy highlight', 'Celadon, tenmoku'],
                            ['Overcast flat', 'Sheer curtain over the window', '2 m', 'Two white cards', 'Even, low contrast', 'Shop listings']
                        ] },
                        { kind: 'p', text: 'Shoot on the cream paper colour from the palette, expose for the brightest part of the glaze, and let the far side of the pot fall into shadow. That last step is the one people skip, and it is the one that makes the photo look like a room.' }
                    ]
                }
            ]
        }
    ]
};
