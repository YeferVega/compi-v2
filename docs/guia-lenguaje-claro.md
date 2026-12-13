# Guía de lenguaje claro de Compi

Cómo escribe y habla Compi. Aplica a la matriz de rutas, a los textos de la app, al asistente de IA y a los borradores de documentos. Las reglas para los modelos de IA están en [`src/lib/lenguaje-claro.ts`](../src/lib/lenguaje-claro.ts) y salen de esta guía.

Investigación hecha el 12 de diciembre de 2026. Fuentes al final.

## Por qué importa

- **Los problemas son comunes y casi siempre cotidianos.** En la encuesta de HiiL a 6.000 personas en Colombia (2024), el 55 % tuvo al menos un problema legal serio en los últimos cuatro años. El más frecuente fue con vecinos (25 % de los problemas), seguido de servicios del Estado y delitos (14 % cada uno).
- **Mucha gente no hace nada, y una razón es no saber qué hacer.** Unas 6 de cada 10 personas tomaron alguna acción. Quienes no actuaron dijeron que no esperaban un buen resultado o que no sabían qué hacer. La mitad de los problemas quedó sin resolver.
- **La gente busca poca ayuda y empieza por la otra parte.** En promedio, cada persona acudió a 1,15 fuentes de ayuda. Lo más común (43 %) fue hablar directo con la otra parte; la Policía fue el actor del Estado más usado.
- **No todas las personas leen con facilidad.** Unas 1,8 millones de personas de 10 años o más no saben leer ni escribir (4 %, cálculo de la Universidad Javeriana con datos del DANE de 2025). La cifra sube mucho en personas mayores. Además, saber leer no es lo mismo que entender un texto difícil.
- **El lenguaje claro funciona, y ayuda a todos.** En un estudio de Nielsen Norman Group, al reescribir un sitio en lenguaje claro, las personas con baja alfabetización pasaron de completar el 46 % de las tareas al 82 %. Las personas con alta alfabetización también mejoraron (68 % a 93 %).

## Marco de referencia

**En Colombia**

- *Guía de lenguaje claro para servidores públicos de Colombia* (DNP, 2015). Es la referencia nacional. Propone cuatro pasos: organizar, escribir, revisar y validar con la audiencia.
- *Guía de lenguaje claro e incluyente del Distrito Capital* (Alcaldía de Bogotá, 2019). Pide oraciones de máximo 15 palabras, una idea por oración y lenguaje incluyente sin barras ni arrobas.
- *Lenguaje claro y accesibilidad* (Rama Judicial, guía pedagógica de 2024). Reconoce que los tecnicismos impiden a la ciudadanía entender las decisiones judiciales. La Corte Constitucional ya ha explicado decisiones en lectura fácil, por ejemplo a un niño en la Sentencia T-262 de 2022 (dato de una columna de opinión; falta verificarlo en la relatoría).
- **No hay una ley general de lenguaje claro aprobada.** Hubo proyectos en 2023 (293/23C, 193/23C) y en 2025 (282/25C), y otros sobre sentencias de lectura fácil (135/23C, 147). La obligación más concreta que encontramos es sectorial: la Resolución 1857 de 2023 del MinTIC. Para Compi esto no cambia nada: el lenguaje claro es lo que permite que la ciudadanía entienda y use la orientación.

**Internacional**

- *ISO 24495-1:2023*. Norma de lenguaje claro con cuatro principios: la persona encuentra lo que necesita (relevante), lo halla fácil (encontrable), lo entiende (comprensible) y lo puede usar (utilizable). Advierte que las fórmulas de legibilidad no bastan: lo que cuenta es si la persona logra usar el texto.
- *Lectura fácil, norma UNE 153101 EX* (España). 130 pautas de redacción y diseño, y validación con personas con dificultades de comprensión.
- *GOV.UK* (Reino Unido). Lenguaje claro obligatorio en todo el sitio, también para temas legales. Partir oraciones de más de 25 palabras. Párrafos de máximo 5 oraciones. Las personas leen solo una parte de la página, así que lo importante va primero.
- *WCAG 2.2* (W3C). Pautas de accesibilidad web: contraste, texto que crece hasta 200 %, espaciado de texto y tamaño de los botones.

## Las reglas de Compi

### Qué decir

1. **Lo más importante primero.** La primera pantalla dice a dónde ir. Después, qué hacer y qué llevar. Al final, el porqué y las normas.
2. **Responda lo que la persona pregunta:** qué hago, a dónde voy, qué llevo, cuánto cuesta y qué pasa si no funciona.
3. **Oriente, no asesore.** No prometa resultados ni diga quién tiene la razón. Si no hay certeza, diga que lo mejor es hablar con una persona y diga dónde.
4. **Cite solo las normas necesarias**, al final, con un enlace. Nunca en el primer párrafo.

### Cómo escribirlo

5. **Oraciones cortas:** 15 palabras o menos. Nunca más de 25.
6. **Una idea por oración**, en orden sujeto, verbo y complemento.
7. **Voz activa y verbos directos.** "Pida una cita", no "La cita deberá ser solicitada".
8. **Palabras comunes.** Si un término jurídico es necesario, explíquelo la primera vez. Ver el glosario.
9. **Siglas completas la primera vez:** "Bienestar Familiar (ICBF)", "Superintendencia de Industria y Comercio (SIC)".
10. **Cifras en números y plazos concretos:** "15 días hábiles (de lunes a viernes, sin festivos)".
11. **En positivo:** diga qué puede hacer la persona, no solo lo que no puede.

### Cómo tratar a la persona

12. **"Usted", con calidez y respeto.** Es el trato esperado en la atención al público en Colombia y el que usa la guía del DNP en sus ejemplos. Nunca diminutivos ni apodos ("mamita", "reinita", "abuelito"), como pide la guía de Bogotá.
13. **Sin culpas ni juicios.** "Su arrendador no le devuelve el depósito", no "Usted no reclamó a tiempo".
14. **Lenguaje incluyente sin barras ni arrobas.** Use "quienes", "la persona" o palabras como "la niñez". Nunca "los/las" ni "tod@s".
15. **Con temas de violencia:** primero la seguridad (123), sin pedir detalles. Diga que no tiene que conciliar con quien le hace daño.

### Formato en pantalla

16. **Listas numeradas para pasos y viñetas para documentos.** Párrafos de máximo 3 oraciones.
17. **Títulos que se entienden solos:** "Qué llevar", no "Requisitos".
18. **Sin mayúsculas sostenidas** en textos ni botones: se leen peor y parecen un grito (GOV.UK, Bogotá, lectura fácil). Solo el logo va en mayúsculas.
19. **Negrita solo para lo clave.** Sin cursivas ni subrayados decorativos; el subrayado es solo para enlaces.
20. **Una sola columna** y lo esencial antes de bajar la pantalla. Las personas con baja alfabetización leen palabra por palabra y se pierden al desplazarse (Nielsen Norman Group).

### Al hablar (Léamelo, lectura de página y asistente)

21. **Ritmo pausado** y frases cortas. Al final, un resumen de una línea: a dónde ir y qué llevar (guía de Bogotá).
22. **Deje terminar a la persona** y repita lo que entendió antes de orientar: "Entendimos que…".

## Glosario: términos jurídicos en palabras de todos los días

| Término | Cómo decirlo |
|---|---|
| Acreedor / deudor | La persona a quien le deben / la persona que debe |
| Arrendador / arrendatario | El dueño o quien le arrienda / quien vive en arriendo |
| Autoridad competente | La entidad que atiende su caso |
| Conciliación | Una reunión con un conciliador para llegar a un acuerdo. Lo acordado se tiene que cumplir. |
| Conciliador en equidad | Una persona de su comunidad, elegida para ayudar a llegar a acuerdos. Es gratis. |
| Requisito de procedibilidad | Paso obligatorio antes de demandar |
| Cuota alimentaria | La plata para los gastos de los hijos: comida, estudio, salud, vivienda |
| Medida de protección | Una orden de la Comisaría para protegerle |
| Radicar / diligenciar | Entregar / llenar |
| Término | Plazo |
| Días hábiles | De lunes a viernes, sin contar festivos |
| Pretensiones | Lo que usted pide |
| Cuantía | Cuánto dinero está en juego |
| Proceso ejecutivo | El cobro de una deuda ante un juez |
| Título valor | Documento de deuda, como una letra o un pagaré |
| Querella | Denuncia que solo puede poner la persona afectada |
| Derecho de petición | Una carta para pedirle algo a una entidad. Le deben responder. |

## Letra y lectura en pantalla

- **Tipografía: Atkinson Hyperlegible Next.** La creó el Braille Institute para personas con baja visión: distingue letras y números que se confunden (I, l, 1; 0, O; b, d). Ojo: no encontramos estudios publicados que midan su efecto; la elegimos por su diseño y porque no estorba a nadie.
- **Fuentes "para dislexia" no.** Un metaanálisis de 2026 encontró evidencia mixta. En otro estudio, la ventaja de una fuente especial desapareció al igualar el espaciado de Arial. Lo que ayuda es el espaciado y una buena sans serif.
- **Tamaño y espacio:** base de 18 px, interlineado de 1,6 y líneas de máximo unos 65 caracteres. La guía de la Asociación Británica de Dislexia (BDA) pide 12 a 14 puntos o más e interlineado de 1,5. WCAG 1.4.12 pide que el texto aguante interlineado de 1,5 sin romperse.
- **Tamaño de letra ajustable:** cuatro niveles, de 18 a 28 px, además del zoom del navegador.
- **Fondo:** texto oscuro sobre un fondo claro que no sea blanco puro, como recomienda la BDA.
- **Modo noche:** gris muy oscuro en vez de negro puro (el negro puro con texto blanco produce halos en personas con astigmatismo). Colores menos saturados para el texto. Respeta la preferencia del teléfono, y la persona puede cambiarla.
- **Contraste:** todo el texto cumple WCAG AA (4,5:1) y casi todo AAA (7:1). Los valores están en `src/app/globals.css`.

## Cómo comprobar un texto

1. **Medirlo:** `npm run legibilidad` calcula el índice INFLESZ de cada ruta, marca las oraciones de más de 15 palabras y los términos del glosario sin explicar. Meta: INFLESZ de 65 o más ("bastante fácil"). Hoy todas las rutas lo cumplen.
2. **Leerlo en voz alta.** Si cuesta decirlo de un tirón, está largo.
3. **Probarlo con personas** (paso de validar del DNP). Pida a cinco personas que no sean abogadas que lean una ruta y respondan: ¿a dónde tiene que ir?, ¿qué tiene que llevar?, ¿qué haría primero? Si alguna falla, reescriba.

Escala INFLESZ (Barrio-Cantalejo, 2008): menos de 40, muy difícil · 40 a 55, algo difícil · 55 a 65, normal · 65 a 80, bastante fácil · más de 80, muy fácil.

## Fuentes

- DNP (2015). [Guía de lenguaje claro para servidores públicos de Colombia](https://sigi.sic.gov.co/SIGI/files/mod_documentos/anexos/221/GUIA%20DEL%20LENGUAJE%20CLARO.pdf) (copia publicada por la SIC). Curso: [DNP, lenguaje claro](https://dnp.gov.co/LaEntidad_/subdireccion-general-prospectiva-desarrollo-nacional/direccion-gobierno-ddhh-paz/Paginas/curso-lenguaje-claro.aspx).
- Alcaldía Mayor de Bogotá (2019). [Guía de lenguaje claro e incluyente del Distrito Capital](https://secretariageneral.gov.co/sites/default/files/2022-08/guia-de-lenguaje-claro-incluyente-del-distrito-capital.pdf).
- Rama Judicial (2024). [Lenguaje claro y accesibilidad](https://sidn.ramajudicial.gov.co/SIDN/DOCTRINA/TABLAS%20DE%20CONTENIDO%20Y%20TEXTOS%20COMPLETOS/342%20-%20DERECHO%20CONSTITUCIONAL%20Y%20PROCESAL%20CONSTITUCIONAL/91655_3_lenguaje_claro_accesibilidad.pdf) (no pudimos leer el PDF completo; supera 10 MB).
- Proyectos de ley: [ponencia del proyecto 293/23C](https://www.ambitojuridico.com/noticias/general/penal/uso-de-lenguaje-claro-en-entidades-publicas-ya-tiene-ponencia-para-segundo), [proyecto 282 de 2025](https://www.camara.gov.co/wp-content/uploads/2025/10/proyectos-ley/documentos/proyecto-34915/p_l_282_2025sc_ley_de_lenguaje_claro-080a8ebb.pdf), [ponencia del proyecto 147 (sentencias de lectura fácil)](https://www.camara.gov.co/wp-content/uploads/2025/12/proyectos-ley/publicaciones/proyecto-33940/PL-147-sentencias-de-lectura-facil.pdf), [Resolución 1857 de 2023 del MinTIC](https://normograma.mintic.gov.co/mintic/compilacion/docs/resolucion_mintic_1857_2023.htm).
- Sentencia T-262 de 2022 en lectura fácil: [columna en Asuntos Legales](https://www.asuntoslegales.com.co/analisis/carlos-parra-dussan-533041/sentencia-en-lenguaje-facil-3623747).
- HiiL (2024). [Necesidades y satisfacción con la justicia en Colombia, resumen ejecutivo](https://www.hiil.org/wp-content/uploads/2024/04/HiiL-Colombia-JNS-2024_Resumen-Ejecutivo.pdf).
- DANE (2024). [Necesidades jurídicas, Encuesta de Convivencia y Seguridad Ciudadana](https://www.dane.gov.co/files/operaciones/ECSC/pres-ECSC-NJ-2024.pdf).
- Analfabetismo: [Uniminuto Radio sobre el informe de la Javeriana (GEIH 2025)](https://www.uniminutoradio.com.co/informe-revela-que-mas-de-18-millones-de-colombianos-no-saben-leer-ni-escribir/).
- ISO (2023). [ISO 24495-1, lenguaje claro: principios y pautas](https://iso.org/standard/78907.html).
- GOV.UK. [Clear language](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-language/), [Clear structure](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-structure/), [Clear titles](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-titles/).
- Nielsen Norman Group (2005). [Writing for lower-literacy users](https://www.nngroup.com/articles/writing-for-lower-literacy-users/).
- HHS. [Health Literacy Online](https://health.gov/healthliteracyonline/what-we-know/full).
- Lectura fácil: [CARM, lenguaje claro y lectura fácil (2022)](https://conocimientoabierto.carm.es/jspui/bitstream/20.500.11914/6324/3/CARM_LenguajeClaro_julio2022.pdf).
- Tipografía: [Atkinson Hyperlegible en Google Fonts](https://fonts.google.com/specimen/Atkinson%2BHyperlegible/about), [All About Vision](https://www.allaboutvision.com/low-vision/atkinson-hyperlegible-typeface/), [metaanálisis sobre fuentes y dislexia (2026)](https://strathprints.strath.ac.uk/97732/1/Azzarello-etal-AD-2026-Does-font-improve-reading-in-dyslexic-children-meta-analysis.pdf), [Marinus y otros (2016)](https://pubmed.ncbi.nlm.nih.gov/27194598/), [guía de estilo de la BDA (copia de 2023)](https://www.bumc.bu.edu/jmedday/files/2025/05/Dyslexia-friendly-style-guide.docx).
- Modo oscuro: [Smashing Magazine (2025)](https://smashingmagazine.com/2025/04/inclusive-dark-mode-designing-accessible-dark-themes/), [Nielsen Norman Group](https://nngroup.com/articles/dark-mode-users-issues).
- Escala INFLESZ: [Barrio-Cantalejo y otros (2008), Anales del Sistema Sanitario de Navarra](https://recyt.fecyt.es/index.php/ASSN/article/download/1953/1390/3366).
