import type { ChatContent } from './script';

export const content: ChatContent = {
    chrome: {
        composer: 'Pregunta sobre color, tipografía o luz',
        followUps: 'Preguntar a continuación',
        thinking: 'Pensando',
        note: 'Una conversación de ejemplo. Las respuestas se escribieron de antemano.',
        threads: 'Conversaciones',
        tryAnother: 'Abrir otra conversación'
    },
    threads: [
        {
            id: 'colour',
            title: 'Una paleta de La gran ola',
            opening: [
                {
                    ask: 'Estoy creando el sitio web de un pequeño taller de cerámica. Sus esmaltes son sobre todo azules y crema. ¿Puedes sacar una paleta de colores de La gran ola de Kanagawa, de Hokusai?',
                    answer: [
                        { kind: 'p', text: 'Buena elección para esmaltes azules. **La gran ola de Kanagawa** se imprimió hacia 1831 dentro de la serie de Hokusai Treinta y seis vistas del monte Fuji, y es una de las primeras estampas japonesas famosas que se apoyan en el **azul de Prusia**, un pigmento sintético que acababa de abaratarse lo bastante como para importarlo en cantidad. Los impresores lo combinaron con índigo, así que la ola lleva dos azules: uno denso, casi verdinegro, en los senos más profundos, y otro más limpio y brillante donde el agua se adelgaza hacia la espuma. Esa división encaja bien en el sitio de un taller, donde normalmente quieres un azul para el texto y la estructura y otro para lo que la gente pulsa.' },
                        { kind: 'p', text: 'Los valores de abajo se eligieron a ojo a partir de un escaneo de museo, así que tómalos como punto de partida y compáralos con tu propia referencia. Las impresiones de la estampa difieren, y el papel de la mayoría de las copias conservadas se ha calentado hasta un crema suave tras casi dos siglos.' },
                        { kind: 'table', head: ['Muestra', 'Nombre', 'Dónde está en la estampa', 'Función en el sitio', 'Sobre espuma', 'Sobre ola profunda'], rows: [
                            ['[swatch:#1B3A5C]', 'Ola profunda', 'Los senos más oscuros y la cresta en forma de garra', 'Texto, cabecera, pie de página', '10,2 : 1', 'Mismo color'],
                            ['[swatch:#3E6A8F]', 'Ola', 'La cara interior más clara de la gran ola', 'Enlaces y botones', '5,0 : 1', '2,0 : 1'],
                            ['[swatch:#F4F0E6]', 'Espuma', 'La espuma y la nieve del Fuji', 'Fondo de la página', 'Mismo color', '10,2 : 1'],
                            ['[swatch:#E9DDC2]', 'Papel', 'El cielo abierto, ahora envejecido hasta el crema', 'Tarjetas y mosaicos de producto', '1,2 : 1', '8,6 : 1'],
                            ['[swatch:#C9A96E]', 'Barca', 'Las barcas alargadas bajo la ola', 'Precios, pequeños detalles', '2,0 : 1', '5,2 : 1'],
                            ['[swatch:#8A857B]', 'Nube', 'La franja gris en lo alto del cielo', 'Separadores, pies de foto pequeños', '3,2 : 1', '3,2 : 1']
                        ] },
                        { kind: 'list', items: [
                            'Usa **Espuma** como fondo de página y **Ola profunda** como texto. Pasan con holgura para lectura larga.',
                            'Usa **Barca** solo sobre el azul oscuro, nunca como texto sobre crema, donde es demasiado pálida para leerse.',
                            'Fotografía las piezas sobre **Papel**. El crema hace que un esmalte celadón o shino se vea más cálido y más parecido a como se ve en la mano.'
                        ] }
                    ]
                },
                {
                    ask: 'Convierte eso en propiedades personalizadas de CSS que pueda pegar en la hoja de estilos.',
                    answer: [
                        { kind: 'p', text: 'Aquí tienes la paleta como un bloque `:root`, más un degradado que puedes poner detrás de la imagen principal para que la página pase del cielo al agua como lo hace la estampa. Todos los demás valores remiten a los seis colores base, de modo que si retocas una muestra, el resto la sigue.' },
                        { kind: 'code', lang: 'css', text: ':root {\n  --deep-wave: #1B3A5C;\n  --wave: #3E6A8F;\n  --spray: #F4F0E6;\n  --paper: #E9DDC2;\n  --boat: #C9A96E;\n  --cloud: #8A857B;\n\n  --text: var(--deep-wave);\n  --link: var(--wave);\n  --surface: var(--spray);\n  --tile: var(--paper);\n  --rule: color-mix(in oklab, var(--cloud) 45%, var(--spray));\n  --hero-wash: linear-gradient(180deg, var(--paper) 0%, var(--spray) 34%, color-mix(in oklab, var(--wave) 18%, var(--spray)) 62%, color-mix(in oklab, var(--deep-wave) 70%, var(--wave)) 100%);\n}' },
                        { kind: 'p', text: 'La larga línea `--hero-wash` es lo único que merece ajustarse a ojo. Si el borde inferior se ve demasiado pesado junto a las fotos de producto, baja la última parada del 70 % al 55 %.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: '¿Qué pares sirven para el texto del cuerpo y cuáles solo para titulares grandes?',
                    answer: [
                        { kind: 'p', text: 'Medido según WCAG 2.2, que pide 4,5 : 1 para texto normal y 3 : 1 para texto grande (unos 24 px, o 19 px en negrita). El azul profundo sobre crema es el único par con el que deberías componer un párrafo largo.' },
                        { kind: 'table', head: ['Texto', 'Fondo', 'Contraste', 'Texto del cuerpo', 'Titulares grandes', 'Uso sugerido'], rows: [
                            ['[swatch:#1B3A5C] Ola profunda', '[swatch:#F4F0E6] Espuma', '10,2 : 1', '**Sí**', 'Sí', 'Todo el texto de lectura'],
                            ['[swatch:#1B3A5C] Ola profunda', '[swatch:#E9DDC2] Papel', '8,6 : 1', '**Sí**', 'Sí', 'Texto en tarjetas de producto'],
                            ['[swatch:#3E6A8F] Ola', '[swatch:#F4F0E6] Espuma', '5,0 : 1', 'Sí', 'Sí', 'Enlaces, etiquetas de botón'],
                            ['[swatch:#3E6A8F] Ola', '[swatch:#E9DDC2] Papel', '4,3 : 1', 'No', 'Sí', 'Solo títulos en tarjetas'],
                            ['[swatch:#C9A96E] Barca', '[swatch:#1B3A5C] Ola profunda', '5,2 : 1', 'Sí', 'Sí', 'Precios en el pie oscuro'],
                            ['[swatch:#8A857B] Nube', '[swatch:#F4F0E6] Espuma', '3,2 : 1', 'No', 'Sí', 'Pies de foto de más de 24 px, o ninguno']
                        ] },
                        { kind: 'p', text: 'Si aun así quieres pies de foto pequeños en gris, oscurece Nube hasta unos `#6F6A61`. Llega a 4,7 : 1 sobre Espuma y sigue pareciendo el mismo gris del cielo.' }
                    ]
                },
                {
                    ask: '¿Por qué el azul se ve distinto en la copia de cada museo?',
                    answer: [
                        { kind: 'p', text: 'Porque no existe un único original. La gran ola es una xilografía, y el editor sacó impresiones de los mismos tacos tallados durante años, posiblemente por miles. Cada tirada se entintaba a mano, así que la profundidad del azul depende de cuánto pigmento aplicó ese día el impresor sobre el taco y de cuánta fuerza usó al frotar el papel. Las impresiones tardías muestran además el desgaste de los tacos: líneas que eran nítidas en las primeras copias empiezan a romperse o a engrosarse.' },
                        { kind: 'p', text: 'El tiempo hizo el resto. El azul de Prusia resiste bien la luz, pero algunos de los otros colorantes son mucho menos estables, y el propio papel amarillea. Una copia que estuvo colgada a la luz del día durante una década tendrá un cielo más cálido y un mar de aspecto más frío que una guardada en un cajón. Por eso los museos exponen la estampa unos meses y luego la dejan descansar a oscuras.' },
                        { kind: 'p', text: 'Para tu sitio es una buena noticia: no hay un azul correcto con el que coincidir. Elige la versión que mejor quede junto a los esmaltes reales del taller y fotografía un cuenco de prueba junto a la pantalla antes de decidirte.' }
                    ]
                },
                {
                    ask: 'Dame un modo oscuro que siga sintiéndose como la misma estampa.',
                    answer: [
                        { kind: 'p', text: 'Invierte los papeles y conserva los tonos. De noche la ola profunda pasa a ser la página, la espuma pasa a ser el texto y el ocre de la barca se convierte en el acento, lo que mantiene el contraste de cálido contra frío que hace funcionar la estampa.' },
                        { kind: 'table', head: ['Función', 'Modo claro', 'Modo oscuro', 'Contraste en oscuro', 'Nota'], rows: [
                            ['Página', '[swatch:#F4F0E6] Espuma', '[swatch:#0F1C2C] Agua nocturna', 'Fondo', 'Un paso más oscuro de Ola profunda'],
                            ['Tarjetas', '[swatch:#E9DDC2] Papel', '[swatch:#1B2B3F] Seno', 'Fondo', 'Eleva las tarjetas con un azul más claro'],
                            ['Texto', '[swatch:#1B3A5C] Ola profunda', '[swatch:#EDE6D6] Espuma marina', '13,8 : 1', 'Ligeramente cálido, nunca blanco puro'],
                            ['Enlaces', '[swatch:#3E6A8F] Ola', '[swatch:#8DB4D8] Aguas someras', '7,9 : 1', 'Azul más claro para que los enlaces sigan siendo azules'],
                            ['Acento', '[swatch:#C9A96E] Barca', '[swatch:#D8BC86] Farolillo', '9,4 : 1', 'Precios y número de artículos en la cesta']
                        ] },
                        { kind: 'code', lang: 'css', text: '@media (prefers-color-scheme: dark) {\n  :root { --surface: #0F1C2C; --tile: #1B2B3F; --text: #EDE6D6; --link: #8DB4D8; --accent: #D8BC86; }\n}' }
                    ]
                }
            ]
        },
        {
            id: 'type',
            title: 'Maquetar un libro de poesía',
            opening: [
                {
                    ask: 'Estoy maquetando un pequeño libro de poesía, de unas 80 páginas. ¿Qué longitud deben tener las líneas y cuánto interlineado necesito?',
                    answer: [
                        { kind: 'p', text: 'Para prosa, el objetivo habitual es una medida de **45 a 75 caracteres** por línea, con unos 66 como punto medio cómodo. Las líneas más cortas obligan al ojo a volver con demasiada frecuencia; las más largas dificultan encontrar el comienzo de la siguiente, y el lector empieza a saltarse o a releer. La poesía cambia la pregunta, porque el poeta ya decidió dónde acaba cada verso. Tu trabajo no es elegir una medida para el texto, sino una página lo bastante ancha para que casi todos los versos quepan sin partirse.' },
                        { kind: 'p', text: 'Así que parte de los poemas. Busca los versos más largos del manuscrito, compónlos al tamaño elegido y haz la caja de texto justo lo bastante ancha para contenerlos. Cuando un verso aun así tenga que continuar en otra línea, sangra el resto de forma visible, unos 1,5 em, para que no se confunda con un verso nuevo. En cuanto al interlineado, la poesía suele pedir algo más de aire que la prosa: letra de 10,5 pt con interlineado de 14 o 14,5 pt es una buena primera prueba para un formato de 5 × 8 pulgadas.' },
                        { kind: 'table', head: ['Ajuste', 'Novela en prosa', 'Libro de poesía', 'Por qué difiere', 'Primera prueba'], rows: [
                            ['Medida', '60–70 caracteres', 'El verso más largo, sin partir', 'Los saltos de línea son del poeta', '28–30 picas'],
                            ['Cuerpo', '10–11 pt', '10,5–11,5 pt', 'Menos palabras por página, más espacio', '10,5 pt'],
                            ['Interlineado', '120–130 %', '130–140 %', 'Los versos se leen despacio, uno a uno', '14 pt'],
                            ['Sangría de continuación', 'No hace falta', '1–2 em', 'Muestra que un verso partido sigue siendo uno', '1,5 em'],
                            ['Espacio entre estrofas', 'Ninguno', 'Una línea en blanco completa', 'Mantiene cada línea en la rejilla', '14 pt']
                        ] },
                        { kind: 'p', text: 'Haz una prueba de dos pliegos con los poemas más difíciles antes de componer el resto. Un poema de versos largos y otro de versos cortos y cortados te dirán más que cualquier regla.' }
                    ]
                },
                {
                    ask: 'Compara algunas tipografías clásicas para los poemas.',
                    answer: [
                        { kind: 'p', text: 'Todas son serifas de estilo antiguo o de transición con una larga historia, y todas tienen versiones digitales de licencia abierta o de amplia disponibilidad. La diferencia real en la página es el color, es decir, lo oscuro y uniforme que se ve un bloque de texto, y cómo se comporta la cursiva, ya que los poemas recurren a ella para títulos y epígrafes.' },
                        { kind: 'table', head: ['Tipografía', 'Origen', 'Fecha', 'Contraste', 'En la página', 'Ideal para'], rows: [
                            ['Jenson', 'Nicolas Jenson, Venecia', '1470', 'Bajo', 'Cálida, algo pesada, muy uniforme', 'Poemas líricos densos'],
                            ['Bembo', 'Francesco Griffo para Aldo Manucio', '1495', 'Bajo', 'Ligera y uniforme, algo reservada', 'Secuencias largas'],
                            ['Garamond', 'Claude Garamont, París', 'h. 1540', 'Medio', 'Elegante, abierta, de ancho económico', 'La mayoría de los libros de poesía'],
                            ['Caslon', 'William Caslon, Londres', 'h. 1730', 'Medio', 'Robusta, viva, algo irregular', 'Poemas de tono llano'],
                            ['Baskerville', 'John Baskerville, Birmingham', '1757', 'Más alto', 'Nítida y luminosa, de letras anchas', 'Poemas cortos, márgenes grandes'],
                            ['Bodoni', 'Giambattista Bodoni, Parma', 'h. 1790', 'Muy alto', 'Glamurosa, frágil en cuerpos pequeños', 'Solo títulos']
                        ] },
                        { kind: 'p', text: 'Para un libro de 80 páginas con poemas variados probaría primero Garamond y después Bembo. Las dos tienen cursivas que se leen bien durante mucho rato y son lo bastante estrechas como para que los versos largos no se partan.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: '¿Vale la misma regla de la medida cuando leo en un monitor ancho?',
                    answer: [
                        { kind: 'p', text: 'Sí, y las pantallas la rompen más a menudo que los libros. Una columna de lectura se mide en píxeles, pero la comodidad depende de los caracteres, y el número de caracteres por línea cambia con el tamaño del texto. Suponiendo un ancho medio de carácter de aproximadamente la mitad del tamaño de la fuente, lo típico en una sans serif:' },
                        { kind: 'table', head: ['Tamaño del texto', 'Carácter medio', 'Columna de 700 px', 'Columna de 900 px', 'Columna de 1100 px', 'Prosa a 900 px'], rows: [
                            ['16 px', 'unos 8 px', '≈ 88 caracteres', '≈ 113 caracteres', '≈ 138 caracteres', 'Demasiado larga'],
                            ['18 px', 'unos 9 px', '≈ 78 caracteres', '≈ 100 caracteres', '≈ 122 caracteres', 'Larga'],
                            ['20 px', 'unos 10 px', '≈ 70 caracteres', '≈ 90 caracteres', '≈ 110 caracteres', 'Aceptable']
                        ] },
                        { kind: 'p', text: 'Así que una columna más ancha y un texto más grande van juntos. Una columna ancha es un regalo para las tablas y el código, donde cada píxel extra muestra más de una fila. Para párrafos largos, ensancha la columna solo hasta donde el tamaño del texto mantenga la línea cerca de los 75 caracteres, o el ojo empezará a perder el sitio en el barrido de vuelta.' }
                    ]
                },
                {
                    ask: '¿Cómo debo tratar las estrofas que cruzan un salto de página?',
                    answer: [
                        { kind: 'p', text: 'Primero, deja los saltos de estrofa en exactamente una línea en blanco, sobre la misma rejilla de línea base que el texto, de modo que las páginas enfrentadas se alineen y el lector pueda contar versos a lo largo del pliego. Si una estrofa tiene que partirse entre páginas, procura dejar al menos dos versos al final de una y dos al principio de la siguiente.' },
                        { kind: 'p', text: 'La verdadera trampa es una página que termina justo en un salto de estrofa. El lector pasa la hoja y no sabe si el espacio en blanco era un salto de estrofa o el final de la página. Muchas editoriales lo resuelven con una pequeña marca al pie de la página, o moviendo un verso para que el salto caiga a mitad de página. Elijas lo que elijas, úsalo en todo el libro.' },
                        { kind: 'code', lang: 'css', text: '.poem { max-inline-size: 30em; font: 10.5pt/14pt "EB Garamond", Garamond, serif; }\n.poem .line { padding-inline-start: 1.5em; text-indent: -1.5em; }\n.poem .stanza { margin-block-end: 14pt; break-inside: avoid-page; }' }
                    ]
                },
                {
                    ask: '¿Con qué formato y papel empezarías?',
                    answer: [
                        { kind: 'p', text: 'La poesía suele imprimirse más estrecha de lo que la gente espera. Un formato de **5 × 8 pulgadas** o de **5,5 × 8,5 pulgadas** es habitual, y en él cabe una caja de texto de 28 a 30 picas con márgenes generosos. Pasa a **6 × 9 pulgadas** solo si el poeta escribe versos larguísimos. Los formatos grandes hacen que los poemas cortos parezcan varados en la página.' },
                        { kind: 'list', items: [
                            'Elige un papel sin estucar, crema o natural, de unos 80 a 100 g/m². Suaviza el reflejo y mantiene la letra con aspecto cálido.',
                            'Comprueba la transparencia. Un papel fino deja que el poema de la página de atrás se trasluzca por el espacio en blanco que tanto cuidaste.',
                            'Deja los márgenes exterior e inferior más grandes que el interior y el superior, para que la caja de texto quede algo alta y hacia el lomo.'
                        ] }
                    ]
                }
            ]
        },
        {
            id: 'light',
            title: 'La luz de la ventana en Vermeer',
            opening: [
                {
                    ask: '¿Cómo pintó Vermeer la luz que entra por una ventana?',
                    answer: [
                        { kind: 'p', text: 'La mayoría de sus interiores usan la misma disposición: una ventana a la izquierda, a menudo con cristales emplomados, que deja entrar una luz de día suave que cae sobre una o dos figuras y una pared lisa detrás de ellas. Como la fuente siempre está a la vista o se intuye, cada superficie de la habitación se puede leer como una respuesta a ella. El lado cercano de una jarra es brillante, el lejano se vuelve frío, y la pared se oscurece gradualmente cuanto más lejos está del cristal. Rara vez muestra luz solar directa. La luz es la uniforme y difusa de un cielo del norte, y por eso las habitaciones parecen quietas y parejas.' },
                        { kind: 'p', text: 'Técnicamente, construyó esa luz por capas. Las sombras se aplicaban finas y oscuras, a veces sobre una capa inferior fría, y las zonas iluminadas se iban elevando con pintura más espesa, clara y opaca. En los bordes más brillantes añadía pequeños puntos separados de pintura pálida, que hoy suelen llamarse pointillés, y que hacen que las cortezas de pan, el latón y las perlas parezcan atrapar la luz. También usó ultramar natural, molido a partir de lapislázuli y más caro que el oro, para la ropa azul y también mezclado en las sombras, lo que ayuda a explicar por qué sus blancos nunca se ven grises.' },
                        { kind: 'table', head: ['Pintura', 'Fecha', 'Colección', 'Fuente de luz', 'Paleta', 'Fíjate en'], rows: [
                            ['El oficial y la muchacha sonriente', 'h. 1657', 'Colección Frick, Nueva York', 'Ventana abierta, a la izquierda', 'Rojos cálidos, marrones del mapa, pared blanca', 'El oficial casi en silueta'],
                            ['La lechera', 'h. 1660', 'Rijksmuseum, Ámsterdam', 'Ventana, arriba a la izquierda', 'Ultramar, amarillo de plomo y estaño, ocre', 'Los puntos de luz en el pan'],
                            ['Muchacha leyendo una carta junto a una ventana abierta', 'h. 1657–1659', 'Gemäldegalerie Alte Meister, Dresde', 'Ventana abierta, a la izquierda', 'Cortina roja, tela verde, vestido verde oliva', 'Su reflejo en el cristal'],
                            ['Mujer joven con una jarra de agua', 'h. 1662', 'Museo Metropolitano de Arte, Nueva York', 'Ventana que ella abre, a la izquierda', 'Azul plateado, lino blanco, latón', 'Las sombras azules en la toca'],
                            ['Mujer sosteniendo una balanza', 'h. 1664', 'National Gallery of Art, Washington', 'Ventana tras una cortina naranja', 'Chaqueta azul, marrones cálidos, oro', 'La balanza vacía a la luz'],
                            ['El arte de la pintura', 'h. 1666–1668', 'Kunsthistorisches Museum, Viena', 'Ventana oculta, a la izquierda, tras una cortina pesada', 'Ultramar, amarillo, baldosas blancas y negras', 'La luz en los pliegues del mapa']
                        ] }
                    ]
                },
                {
                    ask: '¿Qué hace que sus sombras parezcan luminosas en lugar de turbias?',
                    answer: [
                        { kind: 'p', text: 'Sobre todo la temperatura de color. Una sombra sobre una pared encalada a la luz del día no es gris: toma azul del cielo y color cálido del suelo y de los objetos cercanos. Vermeer pintó esas diferencias y mantuvo el negro fuera del color de la pared. En el cuadro de la jarra de agua, la toca blanca se vuelve azul en la sombra, y ese azul se lee como un color propio.' },
                        { kind: 'p', text: 'Los bordes también ayudan. Donde una forma se aparta de la ventana, suavizó el borde para que la luz parezca envolverla, pero donde un objeto se apoya contra la pared brillante a menudo mantuvo el contraste alto y el borde nítido. Nuestros ojos leen esa combinación como aire y distancia. Por último, las paredes nunca están vacías. Agujeros de clavos, grietas tenues y pequeños cambios de tono dan a la luz algo donde posarse, de modo que incluso un muro de yeso desnudo lleva un degradado desde la ventana por todo el lienzo.' }
                    ]
                }
            ],
            followUps: [
                {
                    ask: '¿De verdad usó una cámara oscura?',
                    answer: [
                        { kind: 'p', text: 'Nadie lo sabe, y la cuestión se debate desde hace más de un siglo. Ningún documento menciona una, y el inventario de su casa hecho tras su muerte no lista lentes ni equipo óptico. El argumento a favor se apoya en las propias pinturas: brillos que se desdibujan en pequeños discos suaves, como los puntos desenfocados de una fotografía, primeros planos que parecen algo borrosos y perspectivas tan coherentes que algunos investigadores han reconstruido a partir de ellas la habitación y la pantalla de proyección.' },
                        { kind: 'p', text: 'El argumento en contra es igual de razonable. Los pintores anteriores representaban el espacio de forma convincente con hilos, alfileres y medición cuidadosa, y los brillos suaves se pueden pintar a propósito. El resumen más justo es que quizá miró por una cámara oscura en algún momento, pues muchos de sus contemporáneos en Delft se interesaban por la óptica, pero los cuadros están construidos con pinceles, capas y decisiones que ningún aparato podía tomar por él.' }
                    ]
                },
                {
                    ask: '¿Cómo puedo conseguir esa luz al fotografiar la cerámica del taller?',
                    answer: [
                        { kind: 'p', text: 'Puedes acercarte sorprendentemente con una ventana y dos cartulinas. Usa una ventana que no reciba sol directo, coloca la pieza a su lado para que la luz roce la superficie y apaga todas las demás luces de la habitación. Los esmaltes muestran su profundidad cuando la luz viene de un lado; la luz desde detrás de la cámara los aplana.' },
                        { kind: 'table', head: ['Montaje', 'Luz', 'Distancia a la pieza', 'Relleno', 'Resultado', 'Bueno para'], rows: [
                            ['Luz lateral de Vermeer', 'Ventana al norte, a 90° de la pieza', '1–1,5 m', 'Cartulina blanca enfrente', 'Degradado suave, sombra delicada', 'Cuencos y jarrones'],
                            ['Sombra profunda', 'La misma ventana', '1 m', 'Cartulina negra enfrente', 'Forma marcada, lado oscuro', 'Gres mate'],
                            ['Brillo del esmalte', 'Ventana detrás de la pieza, a 45°', '1,5 m', 'Cartulina blanca delante', 'Borde brillante, reflejo lustroso', 'Celadón, tenmoku'],
                            ['Plano nublado', 'Visillo sobre la ventana', '2 m', 'Dos cartulinas blancas', 'Uniforme, poco contraste', 'Fichas de tienda']
                        ] },
                        { kind: 'p', text: 'Fotografía sobre el color crema del papel de la paleta, expón para la parte más brillante del esmalte y deja que el lado lejano de la pieza caiga en sombra. Ese último paso es el que la gente se salta, y es el que hace que la foto parezca una habitación.' }
                    ]
                }
            ]
        }
    ]
};
