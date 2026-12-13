# Vigencia de las fuentes de las rutas

Revisión del 13 de diciembre de 2026. Fuentes:
- **SIDN** (Sistema de Información Normativa de la Rama Judicial): normas, reformas y sentencias.
- **SUIT** (trámites publicados en gov.co).

**Para:** el abogado que valida las rutas (`src/data/rutas.json`).
**Alcance:** este informe **no cambia ninguna ruta**. Solo señala qué revisar. Las rutas siguen con `validado: false` hasta esa revisión. Cuando el abogado termine una ruta, anota `fecha_revision` y `validado: true`.

## Cómo se mantiene al día
1. Cada ruta guarda sus `fuentes`, con la dirección y la fecha de consulta. No se muestran a la persona.
2. Cada mes se repite esta revisión:
   - En SIDN: reformas, reglamentos y sentencias de constitucionalidad de cada norma citada.
   - En SUIT: los trámites de cada puerta.
   - En LegalApp: la ingesta (`npm run ingesta`) marca los ítems que cambiaron.
3. Si algo cambia, la ruta se marca "en revisión" hasta que el abogado la confirme. **Ningún modelo cambia una ruta.**
4. Compi no se conecta en vivo a sistemas del Estado: usa una copia revisada y con fecha.

## Hallazgos por ruta

### Revisar con prioridad

| Ruta | Norma | Cambio encontrado | Por qué importa |
|---|---|---|---|
| `convivencia_vecinos` | Ley 1801 de 2016 (Código de Policía) | **Ley 2450 de 2025** modifica el artículo 33 (tranquilidad y ruido) y los artículos 93, 180 y 181. **Ley 2492 de 2025** modifica el artículo 206 (funciones de los inspectores de policía). **Ley 2633 de 2026** modifica el artículo 88 | El ruido y las funciones del inspector son el centro de esta ruta |
| `alimentos` | Ley 1564 de 2012 (CGP) y Ley 1098 de 2006 | **Ley 2388 de 2024** modifica el artículo 21 del CGP (competencia de los jueces de familia en única instancia) y adiciona el numeral 13 al artículo 577. **Ley 1878 de 2018** modifica la Ley 1098 (defensor de familia y restablecimiento de derechos) | Puede cambiar a qué juez se acude si no hay acuerdo |
| `consumidor_garantia` | Ley 1480 de 2011 (Estatuto del Consumidor) | **Ley 2444 de 2025** adiciona un parágrafo al artículo 58 (acción de protección al consumidor). **Ley 2439 de 2024** trae medidas para compras por internet | Es el trámite ante la SIC; conviene incluir las compras por internet |
| `posible_delito` | Ley 906 de 2004 | **Ley 1826 de 2017** crea el procedimiento abreviado y el acusador privado: en los delitos querellables se exige conciliación previa. **Ley 2477 de 2025** modifica varios artículos | La ruta podría decir cuándo hay que intentar conciliar antes de la denuncia |
| `violencia_familiar` | Ley 1257 de 2008 | **Decreto 1040 de 2026** desarrolla disposiciones de la ley | Revisar si cambia algo de las medidas de protección |

### Sin cambios que afecten la ruta

| Ruta | Norma | Resultado |
|---|---|---|
| `arriendo_vivienda` | Ley 820 de 2003 | Sentencia C-426-23: declara exequible un inciso del artículo 22. No cambia la ruta |
| Varias | Ley 2220 de 2022 (conciliación) | C-015-24: exequibles los artículos 72, 73 y 75. C-071-24: inexequibles apartes del artículo 113 (Contraloría en conciliaciones con entidades públicas). No afectan las rutas |
| `violencia_familiar`, `alimentos` | Ley 2126 de 2021 (comisarías de familia) | Sin reformas ni sentencias registradas |
| `deuda_me_deben` | Ley 1564 de 2012, artículos 17, 25 y 419 | C-507-14: no se pueden cambiar las cuantías por acuerdo. C-726-14 y C-159-16: el monitorio es exequible. Sin cambios para la ruta. Nota: la **Ley 2445 de 2025** reforma la insolvencia de la persona natural no comerciante; puede servir para quien debe y no puede pagar |
| `convivencia_vecinos` | Ley 675 de 2001 | C-463-24: decisión inhibida. Sin cambios |
| `orientacion_humana` | Ley 2113 de 2021 (consultorios jurídicos) | Sin reformas ni sentencias registradas |

Ninguna de las normas citadas aparece derogada.

## Trámites en SUIT
- **Conciliación:** hay trámites nacionales, como la conciliación en la Superintendencia de Sociedades (T706) y el sistema de conciliadores del Ministerio de Justicia (SICAAC). Las Casas de Justicia y los centros de conciliación locales se buscan por municipio.
- **Violencia intrafamiliar:** algunos municipios publican su ruta de atención. Por ejemplo, Sabaneta tiene la ficha T85763, modificada en 2023. La comisaría de cada municipio puede tener su propio trámite.
- **Jueces de paz:** no tienen trámite en SUIT, porque son justicia comunitaria. Para ubicarlos se necesita el directorio de cada municipio o del Consejo Superior de la Judicatura.

## Pendiente para el abogado
- [ ] Revisar las 5 rutas de la tabla "Revisar con prioridad".
- [ ] Confirmar al juez de paz como alternativa en `convivencia_vecinos` y `deuda_me_deben` (hoy dice "en revisión").
- [ ] Al validar cada ruta, anotar `fecha_revision` y `validado: true`.
