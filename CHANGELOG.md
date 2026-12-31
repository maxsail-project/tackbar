# Changelog

All notable changes to TackBar will be documented in this file.

## v0.7.41 Californian — Find your leg

### English

Navigate the shared sailing debrief by Start, Race and estimated wind-relative Leg from one Analysis Window selector.

### Added

* Estimated Race Legs contextualize existing Primary Wind Segments inside each recognized Start's Race interval. One projection supplies both the selector and Points of Sail, with chronological per-Race Leg numbers, compact Up / Reach / Down / Other labels and approximate whole-minute durations for intervals of at least one minute. Unclassified intervals stay selectable and unnumbered in the list; outside Race contexts, Wind Segments remain available there.
* Existing recorded/Admin Race Ends take precedence. Without one, the provisional upper bound is the next Start minus ten minutes when Starts are more than ten minutes apart, the next Start otherwise, or the available P/C range end for the last Start. Provisional bounds and end-source uncertainty are disclosed.

### Changed

* One synchronized selector offers All, eligible Starts, Races and numbered Legs; without a recognized Start it offers existing Wind Segment shortcuts. Race navigation retains its five-minute pre-start margin. Header and panel actions use the same GPS/UTC window for P/C, replay and Fleet, with Custom for an interval without a valid explicit shortcut.
* Changing or resetting TWD while a numbered Leg is explicitly selected follows the new numbered Leg in the same Race with the greatest positive elapsed-UTC overlap; ties choose the earliest. Its new bounds are applied through shared navigation. Without a match, the previous window remains Custom; later wind changes do not infer a Leg from Custom.

### Limitations

Legs are estimated wind-sector evidence, not official course legs, mark passages or finish crossings. Recorded timer ends can be late; provisional bounds are not actual finishes. Same-sector fragments may share one Leg across an existing GPS gap, retaining fragment and gap provenance without reconstructing samples. Detection, metric-specific gap rules, backend, consent and persistence are unchanged. Broader Viewer redesign and manual trimming are outside this release.

### Issues

- [#39](https://github.com/maxsail-project/tackbar/issues/39) — [#39] Contextualize Wind Segments as estimated Race Legs
- [#303](https://github.com/maxsail-project/tackbar/issues/303) — [#303] Present estimated Race Legs in Points of Sail

### Validation

Both completed Issues record independent review and owner manual PASS after the TWD continuity correction; the acceptance report does not enumerate every manually exercised scenario. The earlier contextual-Leg implementation report records 247 focused tests, 1,777 frontend tests passed (4 skipped), typecheck and production build. [Exact delivered main CI](https://github.com/maxsail-project/tackbar/actions/runs/53009596954) for `a21c7f8` passed release-automation, backend and frontend tests, typecheck, SonarQube Scan and production build. Documentation-only preparation checked accepted-Issue containment, current specifications, bilingual consistency, exact release-body correspondence, artifact absence and the intended diff; no product regression suite was rerun locally.

---

### Español

Navega por el debriefing compartido por Start, Race y Leg estimado relativo al viento desde un único selector de Analysis Window.

### Añadido

* Los Legs de regata estimados contextualizan los Wind Segments existentes de Primary dentro del intervalo Race de cada Start reconocida. Una sola proyección alimenta el selector y Points of Sail, con numeración cronológica por Race, etiquetas compactas Up / Reach / Down / Other y duración aproximada en minutos enteros para intervalos de al menos un minuto. Los intervalos Unclassified siguen siendo seleccionables y no numerados en la lista; fuera del contexto Race se mantienen los Wind Segments.
* Los Race Ends existentes registrados o de Admin tienen prioridad. Sin uno, el límite superior provisional es la siguiente Start menos diez minutos cuando las salidas están separadas por más de diez minutos, la siguiente Start en los demás casos o el final del rango disponible P/C para la última Start. Se explicitan los límites provisionales y la incertidumbre de su procedencia.

### Cambiado

* Un selector sincronizado ofrece All, Starts y Races elegibles y Legs numerados; sin una Start reconocida ofrece accesos a los Wind Segments existentes. La navegación Race conserva cinco minutos previos a la salida. Las acciones de cabecera y panel usan la misma ventana GPS/UTC para P/C, replay y Fleet, con Custom para intervalos sin un acceso explícito válido.
* Al cambiar o restablecer TWD con un Leg numerado seleccionado explícitamente, se sigue el nuevo Leg numerado de la misma Race con mayor solapamiento positivo de tiempo UTC; en caso de empate, el primero cronológicamente. Sus nuevos límites se aplican mediante la navegación compartida. Sin coincidencia, se conserva la ventana anterior como Custom; los cambios posteriores de viento no infieren un Leg desde Custom.

### Limitaciones

Los Legs son evidencia estimada de sectores de viento, no tramos oficiales del recorrido, pasos por baliza ni cruces de llegada. Los finales de temporizador pueden ser tardíos; los límites provisionales no son llegadas reales. Fragmentos del mismo sector pueden compartir un Leg a través de un gap GPS existente, conservando la procedencia de fragmentos y gaps sin reconstruir muestras. No cambian la detección, las reglas de gaps de cada métrica, el backend, el consentimiento ni la persistencia. El rediseño amplio del Viewer y el recorte manual quedan fuera de esta release.

### Issues

- [#39](https://github.com/maxsail-project/tackbar/issues/39) — [#39] Contextualize Wind Segments as estimated Race Legs
- [#303](https://github.com/maxsail-project/tackbar/issues/303) — [#303] Present estimated Race Legs in Points of Sail

### Validación

Ambos Issues completados registran revisión independiente y PASS manual del propietario tras la corrección de continuidad con TWD; el informe no enumera todos los escenarios ejercitados manualmente. El informe previo de implementación de Legs recoge 247 pruebas focalizadas, 1.777 pruebas frontend superadas (4 omitidas), typecheck y build de producción. La [CI del main entregado exacto](https://github.com/maxsail-project/tackbar/actions/runs/53009596954) para `a21c7f8` superó las pruebas de automatización de releases, backend y frontend, typecheck, SonarQube Scan y build de producción. La preparación documental comprobó la inclusión de Issues aceptados, las especificaciones actuales, la coherencia bilingüe, la correspondencia exacta del cuerpo de release, la ausencia de artefactos y el diff previsto; no se repitió la regresión del producto en local.

---

## v0.7.40 Californian — friends to be friends

### English

Go beyond the selected pair when debriefing a shared sailing session: compare accumulated progress and sailing performance across the visible fleet, within the time interval you want to discuss.

### Added

* A new Fleet analysis panel in the Session Viewer, available for restricted Analysis Windows of at least two minutes. Choose the entire window (default) or the interval from its start to the paused replay cursor.
* Signed Upwind and Downwind (including Reach) progress along the effective wind axis, net Total and delta versus Primary, alongside actual Distance sailed and Avg SOG. The same shared TWD control is used; distance and speed remain independent of eligible wind evidence.
* A compact Progress and Sailing comparison, deterministic factual Insights and selectable Progress, Δ vs P, Distance sailed and Avg SOG charts on one shared snapshot. Primary and Comparison come first, followed by contextual boats in stable alphabetical order; contextual identities retain the explicit Compare action.
* A valid paused snapshot remains visible during Play with its actual UTC interval; no calculation runs during replay. Changed inputs invalidate stale data and Pause refreshes the applicable interval. Responsive controls and charts use the Viewer conventions with explicit partial and unavailable readings.

### Limitations

Progress measures advance along the wind axis, not race position or distance sailed. Comparisons and Insights require comparable evidence; missing or partial observations are disclosed and gaps are not bridged. Fleet does not rank boats, infer tactics, or extend other analyses beyond their selected pair. No change to canonical sampling, authorization or backend behavior.

### Issues

- [#307](https://github.com/maxsail-project/tackbar/issues/307) — [#307] Introduce paused Fleet Analysis for the selected Analysis Window

### Validation

The five increments were implemented and reviewed separately. The owner confirmed real-Session manual acceptance PASS OK and an additional independent review without blockers. The final implementation report includes 79 focused tests, synthetic browser validation for original and temporary Viewers at 1440, 768, 375 and 320 px. The earlier analytical increment recorded a representative 135,005-sample benchmark (about 296 ms median in the reported environment, not a latency guarantee). [Feature-branch CI](https://github.com/maxsail-project/tackbar/actions/runs/52958912097) and [PR CI](https://github.com/maxsail-project/tackbar/actions/runs/52962342944) passed, including typecheck, production build and Quality Gate. The [main CI](https://github.com/maxsail-project/tackbar/actions/runs/52963036562) for `54e3d74` passed with 1,584 backend tests (2 skipped), 1,742 frontend tests (4 skipped), typecheck, production build and Quality Gate. No full product regression rerun during documentation-only release preparation.

---

### Español

Amplía el debriefing más allá de la pareja seleccionada: compara el progreso acumulado y el rendimiento de navegación de la flota visible en el intervalo que quieras comentar.

### Añadido

* Nuevo panel de análisis Fleet en el Session Viewer para una Analysis Window restringida de al menos dos minutos. Permite analizar toda la ventana (opción por defecto) o desde su inicio hasta el cursor del replay en pausa.
* Progreso con signo de ceñida (Upwind) y portantes (Downwind, incluido Reach) sobre el eje del viento efectivo, Total neto y diferencia respecto a Primary, junto con la distancia realmente navegada (Distance sailed) y la velocidad media sobre el fondo (Avg SOG). Se utiliza el mismo control TWD compartido; distancia y velocidad no dependen de que la referencia de viento sea elegible.
* Comparación compacta en los grupos Progress y Sailing, Insights factuales deterministas y gráficos seleccionables de Progress, Δ vs P, Distance sailed y Avg SOG sobre una misma instantánea. Primary y Comparison aparecen primero, seguidos de los barcos de contexto en orden alfabético estable; sus identidades conservan la acción explícita Compare.
* Durante Play se mantiene la última instantánea válida de pausa con su intervalo UTC real; no se recalculan métricas durante la reproducción. Los cambios en las entradas invalidan los datos obsoletos y Pause actualiza el intervalo aplicable. Controles y gráficos adaptables siguen las convenciones del Viewer e indican las lecturas parciales o no disponibles.

### Limitaciones

Progress mide avance sobre el eje del viento, no posición en regata ni distancia navegada. Las comparaciones y los Insights necesitan evidencia comparable; las observaciones parciales o ausentes son explícitas y no se unen tramos separados por gaps. Fleet no clasifica barcos, no infiere decisiones tácticas ni amplía los demás análisis más allá de la pareja seleccionada. No hay cambios en el muestreo canónico, la autorización ni el backend.

### Issues

- [#307](https://github.com/maxsail-project/tackbar/issues/307) — [#307] Introduce paused Fleet Analysis for the selected Analysis Window

### Validación

Los cinco incrementos se implementaron y revisaron por separado. El propietario confirmó la aceptación manual PASS OK sobre Sessions reales y una revisión independiente adicional sin bloqueantes. El informe de implementación final recoge 79 pruebas focalizadas, validación sintética en navegador para los Viewers original y temporal a 1440, 768, 375 y 320 px. El incremento analítico anterior registró un benchmark representativo de 135.005 muestras (mediana aproximada de 296 ms en el entorno reportado, sin garantía de latencia). La [CI de la rama](https://github.com/maxsail-project/tackbar/actions/runs/52958912097) y la [CI del PR](https://github.com/maxsail-project/tackbar/actions/runs/52962342944) finalizaron correctamente, incluido typecheck, build de producción y Quality Gate. La [CI de main](https://github.com/maxsail-project/tackbar/actions/runs/52963036562) para `54e3d74` pasó con 1.584 pruebas de backend (2 omitidas), 1.742 pruebas de frontend (4 omitidas), typecheck, build y Quality Gate. No se repitió la regresión completa del producto durante la preparación documental.

---

## v0.7.39 Californian — Fleet Ordering

### English

This patch makes the selected pair immediately identifiable in Start Analysis.

### Changed

* In both P/C and Fleet views of the selected Start table, Primary is listed first and Comparison second when selected. Eligible contextual boats follow in the existing alphabetical identity order. Boat labels, deterministic duplicate suffixes for an unchanged eligible population, colors, metrics, eligibility and Compare interactions are unchanged.

### Limitations

Automated acceptance is authorized for this localized ordering change; no separate manual Viewer acceptance test is required or claimed.

### Issues

- [#304](https://github.com/maxsail-project/tackbar/issues/304) — [#304] Keep P/C first in Start Analysis fleet tables

### Validation

Independent implementation and coordinator review verified 134 focused tests, TypeScript typecheck, production build and diff checks. The [delivery Issue #304](https://github.com/maxsail-project/tackbar/issues/304) is the authoritative record of exact combined candidate full SonarQube CI and acceptance under Fast Track.

---

### Español

Este parche facilita identificar de inmediato la pareja seleccionada en Start Analysis.

### Cambiado

* En ambas vistas, P/C y Fleet, de la tabla de la salida seleccionada, Primary aparece primero y Comparison segundo cuando está seleccionado. Los barcos de contexto elegibles siguen en el orden alfabético de identidad existente. No cambian las etiquetas de barco, los sufijos deterministas de identidades duplicadas cuando se mantiene la población elegible, los colores, las métricas, la elegibilidad ni las interacciones Compare.

### Limitaciones

Se ha autorizado la aceptación automatizada para este cambio localizado de ordenación; no se requiere ni se afirma una prueba manual adicional del Viewer.

### Issues

- [#304](https://github.com/maxsail-project/tackbar/issues/304) — [#304] Keep P/C first in Start Analysis fleet tables

### Validación

La implementación independiente y la revisión del coordinador verificaron 134 pruebas focalizadas, el typecheck de TypeScript, el build de producción y la comprobación del diff. El [Issue de entrega #304](https://github.com/maxsail-project/tackbar/issues/304) es el registro autorizado de la CI completa de SonarQube del candidato combinado exacto y de la aceptación bajo Fast Track.

---

## v0.7.38 Californian — Starting Sequence

### English

This patch presents the Start Analysis speed metrics in chronological order, from the last 15 seconds before the gun to the speed at the gun.

### Changed

* In the shared Start metrics table, ΔSOG 15s now precedes SOG Gun in both P/C and Fleet, whether or not a complete start line is available. With a complete line, Cross, Dist and Line retain their positions after the speed columns. Metric definitions, values, units, eligibility and interactions are unchanged.

### Repository and operations

* An authorized prepared version can be published through the new Publish Release workflow. It verifies the exact preparation record, changelog body and successful exact-SHA CI, creates and verifies the immutable tag and GitHub Release, then explicitly hands off to Deploy Production for that tag.

### Limitations

The presentation change was accepted on automated evidence under the Issue-scoped Low-impact authorization, without a separate manual test. Release publication automation was validated offline; its live execution and deployment must be verified from the corresponding workflow runs.

### Issues

- [#297](https://github.com/maxsail-project/tackbar/issues/297) — [#297] Automate release publication through GitHub Actions
- [#299](https://github.com/maxsail-project/tackbar/issues/299) — [#299] Place ΔSOG 15s before SOG Gun in Start Analysis

### Validation

The independent implementation and coordinator review for #299 recorded 159 focused tests, typecheck and production build. [SonarQube CI on the delivered main commit](https://github.com/maxsail-project/tackbar/actions/runs/50614959427) passed for `919899c`: 33 release-automation tests, 1,584 backend tests passed (2 skipped), 1,660 frontend tests passed (3 skipped), typecheck, coverage reports, Quality Gate and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests locally.

---

### Español

Este parche presenta las métricas de velocidad de Start Analysis en orden cronológico, desde los últimos 15 segundos previos al gun hasta la velocidad en el gun.

### Cambiado

* En la tabla compartida de métricas de Start, ΔSOG 15s aparece ahora antes de SOG Gun tanto en P/C como en Fleet, con o sin línea de salida completa. Con línea completa, Cross, Dist y Line conservan sus posiciones después de las columnas de velocidad. Las definiciones, valores, unidades, elegibilidad e interacciones de las métricas no cambian.

### Repositorio y operaciones

* Una versión preparada y autorizada puede publicarse mediante el nuevo workflow Publish Release. Verifica el registro exacto de preparación, el cuerpo del changelog y el CI correcto del SHA exacto, crea y verifica el tag inmutable y la GitHub Release, y después delega explícitamente en Deploy Production para ese tag.

### Limitaciones

El cambio de presentación se aceptó con evidencia automatizada bajo la autorización específica de impacto Low del Issue, sin una prueba manual adicional. La automatización de publicación se validó sin conexión; su ejecución real y el despliegue deben verificarse a partir de los workflows correspondientes.

### Issues

- [#297](https://github.com/maxsail-project/tackbar/issues/297) — [#297] Automate release publication through GitHub Actions
- [#299](https://github.com/maxsail-project/tackbar/issues/299) — [#299] Place ΔSOG 15s before SOG Gun in Start Analysis

### Validación

La implementación independiente y la revisión del coordinador del #299 registraron 159 pruebas selectivas, typecheck y build de producción. El [CI de SonarQube sobre el commit entregado en main](https://github.com/maxsail-project/tackbar/actions/runs/50614959427) pasó para `919899c`: 33 pruebas de automatización de releases, 1584 pruebas backend superadas (2 omitidas), 1660 pruebas frontend superadas (3 omitidas), typecheck, informes de cobertura, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión de Issues completados, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto en local.

---

## v0.7.37 Californian — Touch-ready Admin

### English

This patch corrects the keyboard hint for manual UTC date-time editing on touch devices in Admin.

### Fixed

* Gun and Race end in the attached-course editor and course import now request a text keyboard rather than a numeric keyboard, allowing entry of the separators in the existing UTC date-time format.
* From, To and Split at in stable-interval editing use the same text keyboard hint. Existing UTC interpretation, second precision, validation, optional clearing, and genuine numeric inputs are unchanged.

### Limitations

Automated tests verify the keyboard hint and existing editing behavior. The product owner explicitly accepted the residual risk and waived manual verification of the Android virtual keyboard; actual keyboard behavior on the target tablet was not manually tested.

### Issues

- [#295](https://github.com/maxsail-project/tackbar/issues/295) — [#295] Fix mobile keyboard for Admin UTC date-time inputs

### Validation

[SonarQube CI on the delivered main commit](https://github.com/maxsail-project/tackbar/actions/runs/50526647815) passed for `e0fc6d1`: 1,584 backend tests passed (2 skipped), 1,660 frontend tests passed (3 skipped), frontend typecheck, production build and Quality Gate. The product owner accepted #295 without a manual test. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests.

---

### Español

Este parche corrige el tipo de teclado solicitado al editar manualmente fechas y horas UTC en dispositivos táctiles desde Admin.

### Corregido

* Gun y Race end, tanto en el editor de recorridos asociados como en la importación de recorridos, solicitan un teclado de texto en lugar de uno numérico, permitiendo introducir los separadores del formato UTC existente.
* From, To y Split at en la edición de intervalos estables utilizan la misma configuración de teclado de texto. La interpretación UTC, la precisión de segundos, la validación, el borrado de campos opcionales y los campos genuinamente numéricos no cambian.

### Limitaciones

Las pruebas automatizadas verifican el tipo de teclado solicitado y el comportamiento de edición existente. El responsable de producto aceptó explícitamente el riesgo residual y renunció a la comprobación manual del teclado virtual de Android; no se ha verificado manualmente su comportamiento en la tablet objetivo.

### Issues

- [#295](https://github.com/maxsail-project/tackbar/issues/295) — [#295] Fix mobile keyboard for Admin UTC date-time inputs

### Validación

El [CI de SonarQube sobre el commit entregado en main](https://github.com/maxsail-project/tackbar/actions/runs/50526647815) pasó para `e0fc6d1`: 1584 pruebas backend superadas (2 omitidas), 1660 pruebas frontend superadas (3 omitidas), typecheck del frontend, build de producción y Quality Gate. El responsable de producto aceptó el #295 sin prueba manual. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.36 Californian — Race-focused Debriefing

### English

This release makes Points of Sail easier to use for a particular race or manually selected interval while keeping wind segments available for successive navigation.

### Changed

* The Points of Sail segment list, its summary count and its type counts follow the last Analysis Window selected outside the segment list, including a race shortcut, manual interval, Start selection or Reset. Whole segments appear when they overlap that scope for a positive duration; touching only its boundary does not include them.
* Selecting a segment still sets the shared Analysis Window to that segment’s full bounds. The segment list, counts and active type filter retain the externally selected scope so another segment can be selected directly. Other analysis follows the actual shared window.

### Added

* A compact **Race** column identifies an existing `Rn` shortcut when the entire original segment belongs unambiguously to its margin-inclusive interval. Segments crossing or overlapping race intervals ambiguously, or outside them, show `—`. The reference does not create an official race assignment.

### Limitations

Race references depend on existing inferred race shortcuts. Wind segmentation and race inference are unchanged; segments and their list scope remain temporary Viewer presentation state, without a new race entity or additional analytical clock.

### Issues

- [#291](https://github.com/maxsail-project/tackbar/issues/291) — [#291] Align Points of Sail with Analysis Window and add race reference

### Validation

The product owner recorded manual **PASS** for #291. [SonarQube CI on the delivered main commit](https://github.com/maxsail-project/tackbar/actions/runs/49441859931) passed for `9f8eabf`: 1,584 backend tests passed (2 skipped), 1,660 frontend tests passed (3 skipped), frontend typecheck, production build and Quality Gate. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests.

---

### Español

Esta versión facilita el uso de Points of Sail para una regata o un intervalo seleccionado manualmente y mantiene los segmentos de viento disponibles para navegar entre ellos sucesivamente.

### Cambiado

* La lista de segmentos de Points of Sail, su recuento resumido y los recuentos por tipo siguen la última Analysis Window seleccionada fuera de la lista, incluido un acceso directo a una regata, un intervalo manual, una Start o Reset. Se muestran segmentos completos cuando se solapan con ese ámbito durante un tiempo positivo; el simple contacto con su límite no los incluye.
* Seleccionar un segmento sigue aplicando sus límites completos a la Analysis Window compartida. La lista, los recuentos y el filtro de tipo activo conservan el ámbito seleccionado externamente para poder elegir otro segmento directamente. Los demás análisis siguen la ventana compartida real.

### Añadido

* Una columna compacta **Race** identifica un acceso directo `Rn` existente cuando el segmento original completo pertenece inequívocamente a su intervalo, incluido el margen previo. Los segmentos que cruzan o se solapan ambiguamente con intervalos de regata, o quedan fuera de ellos, muestran `—`. Esta referencia no crea una asignación oficial de regata.

### Limitaciones

Las referencias dependen de los accesos directos a regatas ya inferidos. La segmentación del viento y la inferencia de regatas no cambian; los segmentos y el ámbito de su lista siguen siendo estado temporal de presentación del Viewer, sin nueva entidad de regata ni otro reloj analítico.

### Issues

- [#291](https://github.com/maxsail-project/tackbar/issues/291) — [#291] Align Points of Sail with Analysis Window and add race reference

### Validación

El responsable de producto registró un **PASS** manual para #291. El [CI de SonarQube sobre el commit entregado en main](https://github.com/maxsail-project/tackbar/actions/runs/49441859931) pasó para `9f8eabf`: 1584 pruebas backend superadas (2 omitidas), 1660 pruebas frontend superadas (3 omitidas), typecheck del frontend, build de producción y Quality Gate. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.35 Californian — The Final Countdown

### English

This release brings Start selection, near-gun metrics and time context together for race debriefing, with an optional bounded Fleet SOG view.

### Changed

* The Start panel lists available Starts in chronological order independently of the current Analysis Window and wind reference. Selecting one focuses its available five-minute pre-gun to two-minute post-gun interval and seeks toward the gun within that interval. Start rows and their type filter leave Points of Sail; its wind segments remain available.
* The selected Start has one compact metrics table with Primary and Comparison by default and optional Fleet rows. It shows recorded **SOG Gun** and **ΔSOG 15s** without requiring a start line; **Cross**, **Dist** and **Line** appear when a complete line exists. The existing near-gun Detail remains available on demand, collapsed by default.
* During an explicitly selected Start, the shared Analysis Window and the SOG, COG, HEEL and TRIM time-series charts use gun-relative time marks while retaining the shared UTC window and replay. Compatible window brushing and panel navigation preserve that Start context; Reset or an incompatible interval clears it.

### Added

* An optional **Fleet** toggle, off by default, adds neutral SOG curves for authorized visible contextual Activities behind the selected pair in the shared Analysis Window during explicit Start context. Curves use the same time and speed scales and break at missing SOG or GPS gaps. This is a retained, bounded proof of concept.

### Limitations

* Fleet readings and curves are limited to the selected Start and available recorded evidence; other analytics still compare at most two Activities. There is no Viewer-created gun, configurable Start interval, separate profile chart or Start Breakdown. Further fleet-debrief research is separate pending work.

### Issues

- [#284](https://github.com/maxsail-project/tackbar/issues/284) — [#284] Extend Start Analysis with relative timeline, fleet profiles and interval breakdown

### Validation

The product owner accepted all six #284 increments and explicitly retained the Fleet SOG PoC. [SonarQube CI on the merged main commit](https://github.com/maxsail-project/tackbar/actions/runs/49369966478) passed for `5891e40`: 1,584 backend tests passed (2 skipped), 1,651 frontend tests passed (3 skipped), frontend typecheck, Quality Gate and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests.

---

### Español

Esta versión reúne la selección de Starts, las métricas próximas al gun y el contexto temporal para analizar las salidas, con una vista Fleet SOG opcional y limitada.

### Cambiado

* El panel Start enumera las Starts disponibles por orden cronológico, independientemente de la Analysis Window actual y de la referencia de viento. Seleccionar una centra el intervalo disponible desde cinco minutos antes hasta dos minutos después del gun y sitúa el replay hacia el gun dentro de ese intervalo. Las filas Start y su filtro de tipo salen de Points of Sail; sus segmentos de viento siguen disponibles.
* La Start seleccionada tiene una única tabla compacta de métricas con Primary y Comparison por defecto y filas Fleet opcionales. Muestra **SOG Gun** y **ΔSOG 15s** registradas sin necesitar una línea de salida; **Cross**, **Dist** y **Line** aparecen cuando existe una línea completa. El Detail próximo al gun sigue disponible bajo demanda, contraído por defecto.
* Durante una Start seleccionada explícitamente, la Analysis Window compartida y los gráficos temporales SOG, COG, HEEL y TRIM usan marcas relativas al gun y conservan la ventana UTC y el replay compartidos. Un ajuste compatible de la ventana y la navegación entre paneles conservan ese contexto; **Reset** o un intervalo incompatible lo desactivan.

### Añadido

* Un control **Fleet** opcional, desactivado por defecto, añade curvas SOG neutrales de Activities contextuales visibles y autorizadas detrás de la pareja seleccionada en la Analysis Window compartida durante una Start explícita. Las curvas usan las mismas escalas de tiempo y velocidad y se interrumpen ante SOG ausente o huecos GPS. Es una prueba de concepto limitada cuya continuidad se ha aprobado.

### Limitaciones

* Las lecturas y curvas Fleet se limitan a la Start seleccionada y a los datos registrados disponibles; los demás análisis siguen comparando como máximo dos Activities. No se crea un gun desde el Viewer ni hay intervalo Start configurable, gráfico Profile separado o Start Breakdown. La investigación adicional sobre análisis de flota es trabajo pendiente por separado.

### Issues

- [#284](https://github.com/maxsail-project/tackbar/issues/284) — [#284] Extend Start Analysis with relative timeline, fleet profiles and interval breakdown

### Validación

El responsable de producto aceptó los seis incrementos de #284 y decidió conservar explícitamente la prueba de concepto Fleet SOG. El [CI de SonarQube sobre el commit integrado en main](https://github.com/maxsail-project/tackbar/actions/runs/49369966478) pasó para `5891e40`: 1584 pruebas backend superadas (2 omitidas), 1651 pruebas frontend superadas (3 omitidas), typecheck del frontend, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.34 Californian — Unzip and Sail

### English

This release accepts Vakaros Connect `.vkx.zip` track exports through the existing track ingestion flow.

### Added

* OVH email ingestion, protected Admin single-file upload and explicit Reprocess accept `.vkx.zip` case-insensitively. A valid archive follows the existing VKX parsing, normalization, Activity and Session pipeline, including available auxiliary observations and device metadata.
* The original ZIP filename and exact received bytes are preserved. Identical received ZIP bytes follow the existing Sailor-scoped Activity reuse rule; equivalent tracks in different containers do not gain cross-format deduplication.

### Limitations

* A `.vkx.zip` must contain exactly one regular, unencrypted, root-level plain `.vkx` file compressed with DEFLATE. Other ZIP formats, compressed GPX, extra or unsafe entries and nested archives remain unsupported. The received-file limit is 16 MiB and the actual expanded-content limit is 160 MiB.

### Issues

- [#286](https://github.com/maxsail-project/tackbar/issues/286) — [#286] Support ingestion of .vkx.zip track files

### Validation

The product owner recorded manual **PASS** for #286. [SonarQube CI on the delivered main commit](https://github.com/maxsail-project/tackbar/actions/runs/49278177228) passed for `b416016`, including 1,584 backend tests passed (2 skipped), 1,628 frontend tests passed (3 skipped), frontend typecheck, coverage-report check, Quality Gate and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests.

---

### Español

Esta versión acepta los tracks `.vkx.zip` exportados desde Vakaros Connect mediante el flujo de ingesta existente.

### Añadido

* La ingesta por email OVH, la carga protegida de un solo archivo en Admin y **Reprocess** explícito admiten `.vkx.zip` sin distinguir mayúsculas de minúsculas. Un archivo válido sigue el flujo existente de análisis VKX, normalización, Activity y Session, incluidas las observaciones auxiliares y los metadatos del dispositivo disponibles.
* Se conservan el nombre original del ZIP y los bytes exactos recibidos. Los mismos bytes ZIP recibidos siguen la regla existente de reutilización de Activity por Sailor; los tracks equivalentes en contenedores distintos no obtienen deduplicación entre formatos.

### Limitaciones

* Un `.vkx.zip` debe contener exactamente un archivo `.vkx` sin comprimir dentro del ZIP, regular, sin cifrar y en la raíz, comprimido con DEFLATE. Otros formatos ZIP, GPX comprimido, entradas adicionales o inseguras y archivos anidados siguen sin admitirse. El límite del archivo recibido es de 16 MiB y el del contenido realmente expandido es de 160 MiB.

### Issues

- [#286](https://github.com/maxsail-project/tackbar/issues/286) — [#286] Support ingestion of .vkx.zip track files

### Validación

El responsable de producto registró un **PASS** manual para #286. El [CI de SonarQube sobre el commit entregado en main](https://github.com/maxsail-project/tackbar/actions/runs/49278177228) pasó para `b416016`, con 1584 pruebas backend superadas (2 omitidas), 1628 pruebas frontend superadas (3 omitidas), typecheck del frontend, comprobación de informes de cobertura, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.33 Californian — Be water, my friend

### English

This release makes the Session Viewer easier to explore on wider screens and lets sailors move directly between Points of Sail segments, including the time around a known Start.

### Changed

* On landscape tablets and laptops at least 1024 px wide and 500 px high, the original and temporary Viewers use a centered content width of up to 1200 px and a map height fitted to the viewport. Individual Analysis charts, Maneuver Profiles charts and Insights, and VS distributions use the width inside their sections while preserving the single reading flow, section order and controls. Smaller layouts are unchanged.
* The Points of Sail **Wind Segments (P)** list and type counts cover all of P's segments over the available range, independent of the current Analysis Window. Selecting a row sets that window without shrinking the list; another row or type can be selected directly. **All** remains the first type button, and the Analysis Window **Reset** returns to the full range.

### Added

* When the Viewer has a Session Start, the segment list includes a **Start** row from five minutes before to two minutes after its gun, clipped to the available range and marked `partial` when clipped. A **Start** type button appears only when such rows exist. These rows overlap the existing wind segments without changing their calculation or Points of Sail metrics.

### Limitations

Start rows require an existing Viewer Session Start; they do not infer a new gun or create a persisted segment. The wide layout applies only at the stated viewport threshold.

### Issues

- [#279](https://github.com/maxsail-project/tackbar/issues/279) — [#279] Use the width inside each Viewer section on landscape tablets and laptops
- [#280](https://github.com/maxsail-project/tackbar/issues/280) — [#280] Make Points of Sail segments a selector and add Start segments before the gun

### Validation

The completed Issues record independent reviews and product-owner manual PASS checks, including representative screen sizes for #279 and Sessions with and without a gun for #280. [SonarQube CI on the merged main candidate](https://github.com/maxsail-project/tackbar/actions/runs/47114355452) passed for `7a11422`, including frontend tests, typecheck, Quality Gate and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not rerun product tests.

---

### Español

Esta versión facilita la exploración del Session Viewer en pantallas anchas y permite pasar directamente entre segmentos de Points of Sail, incluido el intervalo alrededor de una Start conocida.

### Cambiado

* En tablets apaisadas y portátiles con una pantalla de al menos 1024 px de ancho y 500 px de alto, los Viewers originales y temporales usan un contenido centrado de hasta 1200 px y una altura de mapa adaptada a la pantalla. Los gráficos de Individual Analysis, los gráficos e Insights de Maneuver Profiles y las distribuciones VS aprovechan el ancho dentro de sus secciones sin alterar el recorrido de lectura único, el orden de secciones ni los controles. Los diseños más pequeños no cambian.
* La lista **Wind Segments (P)** de Points of Sail y los recuentos por tipo abarcan todos los segmentos de P en el intervalo disponible, independientemente de la Analysis Window actual. Seleccionar una fila establece esa ventana sin reducir la lista; se puede elegir directamente otra fila u otro tipo. **All** sigue siendo el primer botón de tipo, y **Reset** de la Analysis Window recupera el intervalo completo.

### Añadido

* Cuando el Viewer tiene una Session Start, la lista incorpora una fila **Start** desde cinco minutos antes hasta dos minutos después del gun, recortada al intervalo disponible y marcada como `partial` si se recorta. El botón de tipo **Start** solo aparece cuando existen esas filas. Se solapan con los segmentos de viento sin cambiar su cálculo ni las métricas de Points of Sail.

### Limitaciones

Las filas Start requieren una Session Start ya existente en el Viewer; no infieren un nuevo gun ni crean un segmento persistido. El diseño ancho solo se aplica a partir del umbral de pantalla indicado.

### Issues

- [#279](https://github.com/maxsail-project/tackbar/issues/279) — [#279] Use the width inside each Viewer section on landscape tablets and laptops
- [#280](https://github.com/maxsail-project/tackbar/issues/280) — [#280] Make Points of Sail segments a selector and add Start segments before the gun

### Validación

Los Issues completados registran revisiones independientes y pruebas manuales **PASS** del responsable de producto, con tamaños de pantalla representativos para #279 y Sessions con y sin gun para #280. El [CI de SonarQube sobre el candidato integrado en main](https://github.com/maxsail-project/tackbar/actions/runs/47114355452) pasó para `7a11422`, incluidas las pruebas del frontend, typecheck, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión de los Issues completados, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.32 Californian — Tutti Frutti

### English

*A little bit of this, a little bit of that.* This release adds a bounded fleet view of Start Analysis, makes race and replay controls more reliable, reduces shared Session data, and tightens contribution and deployment procedures.

### Added

* The selected Start can show a collapsed **Fleet** table with Cross, Dist and Line readings for currently visible Activities that have start evidence. Primary and Comparison stay present; other analysis remains limited to the selected pair. When only one Start is visible in the Analysis Window, its details and Fleet table appear by default without moving replay.
* A plain tap on the SOG timeline seeks replay and focuses the Primary boat when no Start guide or maneuver marker takes precedence. Selecting a race shortcut sets its Analysis Window, then seeks to that race's Start and focuses the Primary boat.
* The repository has a bilingual private vulnerability reporting policy and bilingual guidance for working with AI coding agents.

### Changed

* The Points of Sail Sector breakdown remains visible after its metric table. The Start Analysis detailed table names its zero-offset column **Gun**.
* Original and temporary shared Session Activity responses omit unused Activity source and filename fields and the Boat ID. Admin and Personal responses are unchanged.
* The documented and implemented Admin Session-renewal default is 90 days. Renewal still replaces the expiry from the current UTC time and does not change capabilities.
* Release and manual production deployment runs now require successful push-to-main SonarQube CI for the exact tagged commit before server access. The deployment checkout action is pinned; the runbook describes the gate and recovery path.

### Fixed

* Race selection is revalidated against the current race identity and clamped Analysis Window. If either changes, the control clears to **All** and does not silently restore a stale choice. Reconciliation that preserves both keeps the race selected.
* Viewer robustness and accessibility corrections keep Weather detail open through replay focus, preserve the map and a matching race selection through Primary track loading, give specific temporary-access error states, and trap and restore focus in the Share dialog. Python signed angular differences remain within the documented circular range. The unused Recharts dependency was removed.

### Repository and operations

* The agent workflow now requires a visible implementation handoff, explicit branch and model choices, independent implementation and review, and a complete report. Release role and preparation procedure are consolidated; CONTRIBUTING explains the flow.

### Limitations

Fleet readings are limited to Cross, Dist and Line for one selected Start; they are not fleet ranking or general multi-boat analytics. Maneuver Loss and Recovery retain the pre-#262 behavior: the proposed gap-aware change was reverted before this release, and its optimization was not merged. The release does not claim that the withdrawn change or a production performance target was delivered.

### Issues

- [#217](https://github.com/maxsail-project/tackbar/issues/217) — [#217] Let the coordinator choose model and effort at increment start and consolidate agent role files
- [#238](https://github.com/maxsail-project/tackbar/issues/238) — [#238] Race control may keep a race selected after Activity reconciliation
- [#239](https://github.com/maxsail-project/tackbar/issues/239) — [#239] Position the replay at the race Start when a race is selected
- [#243](https://github.com/maxsail-project/tackbar/issues/243) — [#243] Keep the Sector breakdown always visible after the Points of Sail metric table
- [#247](https://github.com/maxsail-project/tackbar/issues/247) — [#247] Tap the Analysis Window timeline to move the replay there and focus P on the map
- [#248](https://github.com/maxsail-project/tackbar/issues/248) — [#248] Fix Viewer robustness findings from the #229 audit
- [#249](https://github.com/maxsail-project/tackbar/issues/249) — [#249] Remove unused Activity fields from shared Session responses
- [#250](https://github.com/maxsail-project/tackbar/issues/250) — [#250] Add a collapsed Fleet table to Start Analysis
- [#251](https://github.com/maxsail-project/tackbar/issues/251) — [#251] Select the single visible Start by default in Start Analysis
- [#253](https://github.com/maxsail-project/tackbar/issues/253) — [#253] Label the gun column "Gun" in the Start Analysis detailed table
- [#254](https://github.com/maxsail-project/tackbar/issues/254) — [#254] Add a "Working with AI coding agents" section to CONTRIBUTING.md
- [#264](https://github.com/maxsail-project/tackbar/issues/264) — [#264] Reconcile the 90-day renewal default and the solution overview diagram
- [#265](https://github.com/maxsail-project/tackbar/issues/265) — [#265] Gate production deploys on successful CI for the tagged commit and pin deploy actions

### Validation

The completed Issues record focused checks, independent reviews where required and product-owner acceptance. The #262 rollback restored the earlier algorithm, tests and specification; the product owner manually checked that baseline. [SonarQube CI on the final candidate](https://github.com/maxsail-project/tackbar/actions/runs/46337837534) passed on the exact rollback SHA, including backend and frontend tests, typecheck, Quality Gate and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not repeat product tests.

---

### Español

*Un poco de esto, un poco de aquello.* Esta versión añade una vista acotada de flota en Start Analysis, mejora los controles de carreras y replay, reduce los datos de Sessions compartidas y refuerza los procedimientos de contribución y despliegue.

### Añadido

* La Start seleccionada puede mostrar una tabla **Fleet** plegada por defecto con lecturas Cross, Dist y Line de las Activities visibles que tienen evidencia de salida. Primary y Comparison permanecen presentes; el resto del análisis sigue limitado a la pareja seleccionada. Cuando solo hay una Start visible en la Analysis Window, sus detalles y la tabla Fleet se muestran por defecto sin mover el replay.
* Un toque en la línea temporal SOG mueve el replay y centra el barco Primary cuando no tiene prioridad una guía de Start ni un marcador de maniobra. Seleccionar una carrera establece su Analysis Window, después mueve el replay a la Start y centra el barco Primary.
* El repositorio incorpora una política bilingüe de reporte privado de vulnerabilidades y una guía bilingüe para trabajar con agentes de programación con IA.

### Cambiado

* El desglose por sectores de Points of Sail permanece visible después de su tabla de métricas. La columna de desplazamiento cero de la tabla detallada de Start Analysis se llama **Gun**.
* Las respuestas de Activities de Sessions compartidas, originales y temporales, omiten los campos no usados de origen y nombre de archivo de la Activity y el ID del Boat. Las respuestas de Admin y Personal no cambian.
* El valor por defecto documentado e implementado para renovar una Session desde Admin es de 90 días. La renovación sigue sustituyendo la caducidad desde la hora UTC actual y no modifica las capabilities.
* Los despliegues de producción iniciados por una Release o manualmente exigen ahora CI de SonarQube correcto del push a main para el commit exacto del tag antes de acceder al servidor. La acción de checkout queda fijada a un commit; el runbook describe el control y la recuperación.

### Corregido

* La selección de carrera se revalida con la identidad actual de la carrera y la Analysis Window ajustada. Si cualquiera cambia, el control vuelve a **All** y no restaura silenciosamente una selección obsoleta. La reconciliación que conserva ambas mantiene la carrera seleccionada.
* Las correcciones de robustez y accesibilidad del Viewer mantienen abierto el detalle Weather durante el enfoque por replay, conservan el mapa y una selección de carrera válida durante la carga del track Primary, muestran estados específicos para errores de acceso temporal y contienen y restauran el foco en el diálogo Share. Las diferencias angulares con signo en Python siguen dentro del intervalo circular documentado. Se eliminó la dependencia Recharts no utilizada.

### Repositorio y operaciones

* El flujo para agentes exige ahora un handoff de implementación visible, elecciones explícitas de rama y modelo, implementación y revisión independientes y un informe completo. Se consolidaron el rol y el procedimiento de preparación de releases; CONTRIBUTING explica el flujo.

### Limitaciones

Las lecturas Fleet se limitan a Cross, Dist y Line de una Start seleccionada; no constituyen una clasificación de flota ni análisis general de varios barcos. Maneuver Loss y Recovery conservan el comportamiento anterior a #262: el cambio propuesto para gaps se revirtió antes de esta versión y su optimización no se integró. La versión no afirma que el cambio retirado ni un objetivo de rendimiento en producción se hayan entregado.

### Issues

- [#217](https://github.com/maxsail-project/tackbar/issues/217) — [#217] Let the coordinator choose model and effort at increment start and consolidate agent role files
- [#238](https://github.com/maxsail-project/tackbar/issues/238) — [#238] Race control may keep a race selected after Activity reconciliation
- [#239](https://github.com/maxsail-project/tackbar/issues/239) — [#239] Position the replay at the race Start when a race is selected
- [#243](https://github.com/maxsail-project/tackbar/issues/243) — [#243] Keep the Sector breakdown always visible after the Points of Sail metric table
- [#247](https://github.com/maxsail-project/tackbar/issues/247) — [#247] Tap the Analysis Window timeline to move the replay there and focus P on the map
- [#248](https://github.com/maxsail-project/tackbar/issues/248) — [#248] Fix Viewer robustness findings from the #229 audit
- [#249](https://github.com/maxsail-project/tackbar/issues/249) — [#249] Remove unused Activity fields from shared Session responses
- [#250](https://github.com/maxsail-project/tackbar/issues/250) — [#250] Add a collapsed Fleet table to Start Analysis
- [#251](https://github.com/maxsail-project/tackbar/issues/251) — [#251] Select the single visible Start by default in Start Analysis
- [#253](https://github.com/maxsail-project/tackbar/issues/253) — [#253] Label the gun column "Gun" in the Start Analysis detailed table
- [#254](https://github.com/maxsail-project/tackbar/issues/254) — [#254] Add a "Working with AI coding agents" section to CONTRIBUTING.md
- [#264](https://github.com/maxsail-project/tackbar/issues/264) — [#264] Reconcile the 90-day renewal default and the solution overview diagram
- [#265](https://github.com/maxsail-project/tackbar/issues/265) — [#265] Gate production deploys on successful CI for the tagged commit and pin deploy actions

### Validación

Los Issues completados registran comprobaciones focalizadas, revisiones independientes cuando correspondían y aceptación del responsable de producto. La reversión de #262 restauró el algoritmo, las pruebas y la especificación anteriores; el responsable de producto comprobó manualmente esa base. El [CI de SonarQube sobre el candidato final](https://github.com/maxsail-project/tackbar/actions/runs/46337837534) pasó sobre el SHA exacto de la reversión, con pruebas de backend y frontend, typecheck, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión de los Issues completados, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.31 Californian — Garota de Ipanema

### English

This release adds reviewed GeoRacing race courses to Sessions, so sailors can see course elements during replay and use a course gun and start line in Start Analysis.

### Added

* Admin **Courses** imports a GeoRacing elements GPX separately from Activity ingestion. It proposes track roles and stable position intervals, flags duplicate or stationary trackers, and lets an Admin review roles, gate ids, intervals, gun and race end on a timed map preview. A validated course can be downloaded as JSON.
* A reviewed course can be attached to a Session, with one course per race and overlapping courses replaced. When validation finds exactly one candidate Session, attachment occurs in that action; otherwise the Admin chooses a Session. Admin Session detail lists attached courses and supports detaching or editing their gun and end times. The original GPX is preserved while the course is attached.
* The shared Viewer draws course marks, a solid start line and a dashed finish line at their valid replay times. Original and temporary Session capabilities use the existing authorization and expiry checks to read courses.
* A course with an Admin-entered gun supplies a Session Start. Within the course time range it replaces inferred VKX Starts; Start Analysis uses the course gun and available line endpoints with the source **Course · Admin**. Race shortcuts use the course end when set and otherwise retain the existing VKX race-end rule.

### Limitations

Course import is Admin-only and requires human review. It does not admit multi-track GPX as an Activity, infer an official gun or wind, or provide mark-rounding, race-result or tactical analysis. A course without a gun supplies no Start; line-dependent readings remain unavailable when its start-line endpoints have no position at the gun. GeoRacing source exports are not committed as fixtures; the committed tests use synthetic course data.

### Issues

- [#242](https://github.com/maxsail-project/tackbar/issues/242) — [#242] Import a GeoRacing course as Session course context (Admin)

### Validation

The completed Issue records focused parser, persistence, authorization, Viewer and Start Analysis tests, CI for each increment, and product-owner tablet checks with real GeoRacing course and Activity exports. [SonarQube CI on the merged main candidate](https://github.com/maxsail-project/tackbar/actions/runs/46029020853) passed the full backend and frontend suites, typecheck, Quality Gate and production build. Release preparation checked Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not repeat product tests.

---

### Español

Esta versión añade recorridos de GeoRacing revisados a las Sessions para ver sus elementos durante el replay y utilizar la hora y la línea de salida del recorrido en Start Analysis.

### Añadido

* Admin **Courses** importa un GPX de elementos de GeoRacing por separado de la ingesta de Activities. Propone funciones para los tracks e intervalos de posición estables, señala rastreadores duplicados o estacionarios y permite revisar funciones, identificadores de puertas, intervalos, hora de salida y fin de carrera en un mapa con control temporal. El recorrido validado puede descargarse como JSON.
* Un recorrido revisado se puede asociar a una Session, con uno por carrera y sustitución de recorridos cuyos rangos se solapan. Si la validación encuentra exactamente una Session candidata, la asociación ocurre en esa acción; en los demás casos Admin elige la Session. El detalle de la Session en Admin muestra los recorridos asociados y permite desvincularlos o editar sus horas de salida y fin. El GPX original se conserva mientras el recorrido está asociado.
* El Viewer compartido muestra las balizas, una línea de salida continua y una línea de llegada discontinua en sus momentos válidos de replay. Las capabilities originales y temporales de Session usan los controles de autorización y caducidad existentes para leer los recorridos.
* Un recorrido con hora de salida introducida en Admin aporta una Session Start. Dentro del rango temporal del recorrido sustituye las salidas inferidas de VKX; Start Analysis usa la hora y los extremos disponibles de la línea con la fuente **Course · Admin**. Los accesos directos a carreras usan el fin del recorrido cuando existe y, en caso contrario, conservan la regla existente para el fin de carrera de VKX.

### Limitaciones

La importación de recorridos es exclusiva de Admin y requiere revisión humana. No admite GPX de varios tracks como Activity, no infiere una hora de salida oficial ni el viento y no ofrece análisis de pasos de baliza, resultados o decisiones tácticas. Un recorrido sin hora de salida no aporta ninguna Start; las lecturas que necesitan la línea quedan indisponibles si sus extremos no tienen posición en esa hora. Los archivos originales de GeoRacing no se incluyen como fixtures; las pruebas incluidas usan datos sintéticos.

### Issues

- [#242](https://github.com/maxsail-project/tackbar/issues/242) — [#242] Import a GeoRacing course as Session course context (Admin)

### Validación

El Issue completado registra pruebas focalizadas de parsing, persistencia, autorización, Viewer y Start Analysis, CI de cada incremento y comprobaciones en tablet del responsable de producto con archivos reales de recorrido y Activity de GeoRacing. El [CI de SonarQube sobre el candidato integrado en main](https://github.com/maxsail-project/tackbar/actions/runs/46029020853) pasó las suites completas de backend y frontend, typecheck, Quality Gate y build de producción. Durante la preparación se comprobaron la inclusión del Issue, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.30 Californian — Blink and You'll Miss It

### English

This release keeps Individual Analysis usable on large tracks and removes avoidable work when opening a Comparison or replaying a Session.

### Fixed

* Individual Analysis now calculates chart ranges and appends smoothed SOG/COG segments without spreading track-sized arrays into JavaScript calls. A full Analysis Window over a large accepted Activity no longer fails with an argument-limit error.
* New Vakaros CSV and VKX processing retains the first navigation row in source order for each UTC and discards later rows at that time. Existing stored Activity tracks remain unchanged until explicit Activity Reprocess from the preserved original. The Viewer maneuver-profile index also handles equal UTC values in existing tracks, while circular course calculations and profile output retain their previous results.
* The HEEL/SOG density presentation is reused across replay frames until its canonical tracks or Analysis Window change. Selecting a Comparison reconciles the shared Analysis Window before the Viewer commits the new selection, avoiding the stale intermediate window and duplicate heavy calculations. Selection, reset and replay semantics remain unchanged.

### Repository and operations

* The engineering maturity model, evidence-based baseline and adoption roadmap are available in the repository, with a short bilingual README introduction. This records the ongoing engineering initiative without asserting a completed maturity level.
* The production runbook records response compression already enabled in Caddy. This release makes no server configuration change.

### Limitations

The real production-track profiling targets for the maneuver and Viewer improvements have not been re-measured; the product owner accepted that deferred verification. The representative local maneuver-profile benchmark used synthetic data and does not establish the target on the real track. Existing Vakaros Activities are not bulk reprocessed.

### Issues

- [#231](https://github.com/maxsail-project/tackbar/issues/231) — [#231] Establish the engineering maturity baseline
- [#233](https://github.com/maxsail-project/tackbar/issues/233) — [#233] Individual Analysis crashes the Viewer on large Activities
- [#234](https://github.com/maxsail-project/tackbar/issues/234) — [#234] Maneuver profile population full-scans tracks with duplicate timestamps
- [#235](https://github.com/maxsail-project/tackbar/issues/235) — [#235] Enable response compression in production
- [#236](https://github.com/maxsail-project/tackbar/issues/236) — [#236] Single-pass Comparison selection and per-frame density in Viewer

### Validation

The completed product Issues record focused tests, independent review and product-owner manual acceptance; #234 and #236 explicitly defer real-track production profiling. [SonarQube CI on the final candidate](https://github.com/maxsail-project/tackbar/actions/runs/45815280489) passed 1411 backend tests (1 skipped), 1459 frontend tests (3 skipped), typecheck, the Quality Gate and the production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not repeat product tests.

---

### Español

Esta versión mantiene utilizable Individual Analysis con tracks grandes y evita trabajo innecesario al abrir una Comparison o reproducir una Session.

### Corregido

* Individual Analysis ahora calcula los rangos de los gráficos y añade segmentos suavizados de SOG/COG sin expandir arrays del tamaño del track en llamadas de JavaScript. Una Analysis Window completa de una Activity grande admitida ya no falla por el límite de argumentos.
* El nuevo procesamiento de CSV y VKX de Vakaros conserva la primera fila de navegación en orden de origen para cada UTC y descarta las filas posteriores con esa hora. Los tracks de Activities ya almacenados permanecen intactos hasta un Activity Reprocess explícito desde el original conservado. El índice de perfiles de maniobra del Viewer también admite valores UTC iguales en tracks existentes, mientras los cálculos circulares de rumbo y los perfiles conservan sus resultados anteriores.
* La presentación de densidad HEEL/SOG se reutiliza durante los fotogramas de replay hasta que cambian los tracks canónicos o la Analysis Window. Al seleccionar una Comparison, la Analysis Window compartida se reconcilia antes de que el Viewer confirme la nueva selección, evitando la ventana intermedia desactualizada y los cálculos pesados duplicados. Las reglas de selección, reinicio y replay no cambian.

### Repositorio y operaciones

* El modelo de madurez de ingeniería, la evaluación inicial basada en evidencias y la hoja de ruta de adopción están disponibles en el repositorio, con una breve introducción bilingüe en README. Esto documenta la iniciativa de ingeniería en curso sin afirmar que se haya alcanzado un nivel de madurez.
* El runbook de producción documenta la compresión de respuestas ya activada en Caddy. Esta versión no cambia la configuración del servidor.

### Limitaciones

Los objetivos de rendimiento con el track real de producción para las mejoras de maniobras y del Viewer aún no se han vuelto a medir; el responsable de producto aceptó aplazar esa verificación. La prueba local representativa de perfiles de maniobra usó datos sintéticos y no demuestra el objetivo con el track real. Las Activities Vakaros existentes no se reprocesan en bloque.

### Issues

- [#231](https://github.com/maxsail-project/tackbar/issues/231) — [#231] Establish the engineering maturity baseline
- [#233](https://github.com/maxsail-project/tackbar/issues/233) — [#233] Individual Analysis crashes the Viewer on large Activities
- [#234](https://github.com/maxsail-project/tackbar/issues/234) — [#234] Maneuver profile population full-scans tracks with duplicate timestamps
- [#235](https://github.com/maxsail-project/tackbar/issues/235) — [#235] Enable response compression in production
- [#236](https://github.com/maxsail-project/tackbar/issues/236) — [#236] Single-pass Comparison selection and per-frame density in Viewer

### Validación

Los Issues de producto completados registran pruebas focalizadas, revisión independiente y aceptación manual del responsable de producto; #234 y #236 aplazan expresamente las mediciones con el track real en producción. El [CI de SonarQube sobre el candidato final](https://github.com/maxsail-project/tackbar/actions/runs/45815280489) pasó 1411 pruebas de backend (1 omitida), 1459 de frontend (3 omitidas), el typecheck, el Quality Gate y el build de producción. Durante la preparación se comprobaron la inclusión de los Issues completados, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.29 Californian — Start Me Up

### English

This release adds a neutral Start Analysis view and makes the Viewer's analysis panels easier to reach on a phone.

### Added

* **Start Analysis** uses inferred Session Starts and start lines to show each selected Activity's crossing time and recorded SOG, signed distance to the line and PIN-to-BOAT position at the gun. It lists only Starts inside the Analysis Window. Selecting one seeks the shared replay clock to its inferred gun time and opens a detailed table of recorded SOG, distance, COG, Heel and, when available, HDG at −15, −5, 0, +5 and +15 seconds; a Comparison adds a neutral upwind **Lead** reading when an effective TWD exists.
* With an inferred line and effective TWD, Start Analysis also shows line length, geometric bias, favoured end (**PIN**, **BOAT** or **Square**) and the TWD source. A short recorded race end is noted as elapsed time without inferring its cause. Values stay unavailable where line, sample, sensor or wind evidence is missing; telemetry is never interpolated through gaps.

### Changed

* The former **Wind Analysis** panel is named **Points of Sail**; its help label follows the new name, while Wind Segments and wind calculations keep their behavior.
* One compact **Start · Maneuvers · Points of Sail** button row replaces three stacked analysis headers. Available panels start closed; opening one closes the other, and tapping the active button closes it. Start appears only with an inferred Start, Points of Sail only with an effective TWD, and each panel retains its internal selection and filters.

### Limitations

Start and line positions are inferred, not official race decisions. Line distances refer to the GPS antenna, not the bow. The course-side sign assumes PIN is the port end when looking up the course; a reversed line would invert the sign. A crossing may count up to 10 m beyond a recorded line end, while the reported line percentage keeps its measured value. No OCS, recall, result or performance ranking is inferred.

### Issues

- [#38](https://github.com/maxsail-project/tackbar/issues/38) — [#38] Start analysis
- [#224](https://github.com/maxsail-project/tackbar/issues/224) — [#224] Rename the Wind Analysis section to Points of Sail
- [#225](https://github.com/maxsail-project/tackbar/issues/225) — [#225] Analysis sections as one row of buttons

### Validation

The completed Issues record focused implementation checks; the product owner manually accepted #38 with private real sailing data and #225 after its phone-width check. #224 was accepted on automated evidence under its Issue-scoped authorization. [SonarQube CI on the final candidate](https://github.com/maxsail-project/tackbar/actions/runs/45304894495) passed 1406 backend tests (1 skipped), 1446 frontend tests (2 skipped), typecheck, the Quality Gate and the production build. Release preparation checked the completed Issues against the commit range, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not repeat product tests.

---

### Español

Esta versión añade una vista neutral de Start Analysis y facilita el acceso a los paneles de análisis del Viewer en el móvil.

### Añadido

* **Start Analysis** usa las Session Starts y líneas de salida inferidas para mostrar, por cada Activity seleccionada, el tiempo de cruce y SOG registrado, la distancia con signo a la línea y la posición entre PIN y BOAT en el momento de la salida. Solo enumera las salidas incluidas en la Analysis Window. Al seleccionar una, el reloj compartido de replay va a su hora inferida y se abre una tabla con SOG, distancia, COG, Heel y, cuando existe, HDG registrados a −15, −5, 0, +5 y +15 segundos; una Comparison añade una lectura neutral de **Lead** hacia barlovento cuando hay TWD efectivo.
* Con una línea inferida y TWD efectivo, Start Analysis también muestra la longitud de la línea, su sesgo geométrico, el extremo favorecido (**PIN**, **BOAT** o **Square**) y la fuente del TWD. Un fin de carrera registrado poco después se indica como tiempo transcurrido, sin inferir su causa. Los valores quedan indisponibles cuando falta evidencia de línea, muestra, sensor o viento; nunca se interpola telemetría a través de intervalos sin GPS.

### Cambiado

* El panel antes llamado **Wind Analysis** pasa a llamarse **Points of Sail**; su etiqueta de ayuda sigue el nuevo nombre, mientras Wind Segments y los cálculos de viento mantienen su comportamiento.
* Una fila compacta de botones **Start · Maneuvers · Points of Sail** sustituye las tres cabeceras de análisis apiladas. Los paneles disponibles empiezan cerrados; abrir uno cierra el anterior y pulsar el activo lo cierra. Start aparece solo con una salida inferida, Points of Sail solo con TWD efectivo, y cada panel conserva sus selecciones y filtros internos.

### Limitaciones

Las salidas y líneas son inferidas, no decisiones oficiales de regata. Las distancias a la línea parten de la antena GPS, no de la proa. El signo del lado del recorrido supone que PIN está a babor al mirar hacia barlovento; una línea invertida invertiría el signo. Un cruce puede contar hasta 10 m más allá de un extremo registrado, mientras el porcentaje de línea conserva el valor medido. No se infiere OCS, llamada, resultado ni clasificación de rendimiento.

### Issues

- [#38](https://github.com/maxsail-project/tackbar/issues/38) — [#38] Start analysis
- [#224](https://github.com/maxsail-project/tackbar/issues/224) — [#224] Rename the Wind Analysis section to Points of Sail
- [#225](https://github.com/maxsail-project/tackbar/issues/225) — [#225] Analysis sections as one row of buttons

### Validación

Los Issues completados registran pruebas focalizadas de implementación; el responsable de producto aceptó manualmente #38 con datos reales privados de navegación y #225 tras su comprobación en ancho móvil. #224 se aceptó con evidencia automatizada según su autorización específica. El [CI de SonarQube sobre el candidato final](https://github.com/maxsail-project/tackbar/actions/runs/45304894495) pasó 1406 pruebas de backend (1 omitida), 1446 de frontend (2 omitidas), el typecheck, el Quality Gate y el build de producción. Durante la preparación se comprobaron los Issues completados frente al rango de commits, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.28 Californian — Race Against the Machine

### English

This release lets sailors focus the shared Analysis Window on a race and its five-minute pre-start period using recorded Vakaros race timing.

### Added

* A compact **Race** select beside replay speed offers `All` and available `R1`, `R2`… shortcuts. Selecting a race sets the shared Analysis Window from its inferred Session Start minus five minutes through the latest recorded race end before the next Start, clamped to the available range. `All` and Reset restore the full range. The control is absent when no race qualifies.
* Original and temporary shared Session reads provide `RACE_END` observations alongside the already supported `RACE_START` observations for currently visible Activities. Existing capability, expiry, revocation, membership and `ACTIVE` visibility checks remain in force.

### Changed

* Race numbers follow their existing Session Start numbers, so a missing race end can leave a skipped `R` number. A race shortcut works for the shared window even when a selected Activity is GPX. Timer countdowns alone do not create races, and a Start without a recorded end has no shortcut. These are ephemeral Viewer filters, not official races or persisted Race records; tracks and Session Start behavior are unchanged.

### Issues

- [#220](https://github.com/maxsail-project/tackbar/issues/220) — [#220] Race shortcuts for the Analysis Window from VKX race timing

### Validation

The completed Issue records focused implementation tests and the product owner's manual PASS with a private real VKX race day, including a narrow-screen check. [SonarQube CI on the merged candidate](https://github.com/maxsail-project/tackbar/actions/runs/45214038819) passed 1406 backend tests (1 skipped), 1383 frontend tests (2 skipped), typecheck, the Quality Gate and the production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and the final diff; it did not repeat product tests.

---

### Español

Esta versión permite centrar la Analysis Window compartida en una carrera y sus cinco minutos previos a la salida mediante los tiempos de carrera registrados por Vakaros.

### Añadido

* Un selector compacto **Race** junto a la velocidad de replay ofrece `All` y los accesos disponibles `R1`, `R2`… Al elegir una carrera, la Analysis Window compartida abarca desde cinco minutos antes de su Session Start inferida hasta el último fin de carrera registrado antes de la siguiente salida, ajustada al rango disponible. `All` y Reset restauran el rango completo. Si no hay carreras válidas, el selector no aparece.
* Las lecturas de Session compartida original y temporal incluyen observaciones `RACE_END` junto a las `RACE_START` ya admitidas para Activities visibles. Se mantienen las comprobaciones de capability, caducidad, revocación, pertenencia y visibilidad `ACTIVE`.

### Cambiado

* La numeración de carreras sigue la de las Session Starts existentes, por lo que una carrera sin fin registrado puede dejar un número `R` sin usar. El acceso directo ajusta la ventana compartida incluso cuando una Activity seleccionada es GPX. Una cuenta atrás por sí sola no crea una carrera y una salida sin fin registrado no ofrece acceso directo. Son filtros efímeros del Viewer, no carreras oficiales ni registros Race persistidos; los tracks y el comportamiento de Session Starts no cambian.

### Issues

- [#220](https://github.com/maxsail-project/tackbar/issues/220) — [#220] Race shortcuts for the Analysis Window from VKX race timing

### Validación

El Issue completado registra pruebas focalizadas de implementación y el PASS manual del responsable de producto con una jornada real VKX privada, incluida la comprobación en pantalla estrecha. El [CI de SonarQube sobre el candidato integrado](https://github.com/maxsail-project/tackbar/actions/runs/45214038819) pasó 1406 pruebas de backend (1 omitida), 1383 de frontend (2 omitidas), el typecheck, el Quality Gate y el build de producción. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y el diff final; no se repitieron las pruebas de producto.

---

## v0.7.27 Californian — Mind the Gap

### English

This release keeps useful sailing tracks with bounded GPS interruptions while making missing navigation evidence visible and excluding it from continuous-sailing calculations.

### Added

* Plain GPX can contain at most two isolated intervals over 10 seconds, each no longer than 90 seconds and together no more than 5% of the track duration, while retaining the median ≤2 s and nearest-rank P95 ≤5 s quality checks. Rejections report the violated criteria without private track details.
* Activities of any source carry a derived gap summary. My Activities shows a compact count and duration notice when gaps exist; protected Admin diagnostics shows only aggregate gap count and duration.
* The Viewer marks unavailable GPS time on the SOG timeline and near the Analysis Window when the selected P or C Activity overlaps a gap. Recorded map tracks stop at gap endpoints; a separate dashed chord and its detail show only the net geometric displacement between recorded endpoints, not a sailed path.

### Changed

* GPX-derived SOG and COG use samples within the same continuous run. Summary and Wind Distance exclude cross-gap chords, Avg SOG excludes gap time, and Wind Efficiency is unavailable when the window overlaps a gap. Metric charts break at gaps. During replay inside a gap, the affected marker stays greyed at its last recorded point with **No GPS data**, and current telemetry is unavailable; the shared clock and other Activities continue.
* Gap handling in analysis and presentation also applies to Vakaros Activities with intervals over 10 seconds. Vakaros admission, parsing and device-reported SOG/COG are unchanged. No samples or sailing path are inferred inside gaps.

### Operational note

After deployment, the runtime owner should dry-run and apply the idempotent gap-summary backfill for existing Activities from stored normalized tracks, following the production runbook. This maintenance has not been performed during release preparation.

### Issues

- [#218](https://github.com/maxsail-project/tackbar/issues/218) — [#218] Admit plain GPX with isolated gaps and handle temporal gaps across sources

### Validation

The completed Issue records focused implementation checks and the product owner's manual PASS, including a private real GPX file. [SonarQube CI on the merged candidate](https://github.com/maxsail-project/tackbar/actions/runs/45155621601) passed backend and frontend tests with coverage, typecheck, the quality-gated scan and production build. Release preparation checked completed-Issue inclusion, current documentation, bilingual consistency, publication absence, release-body correspondence and the final diff; it did not repeat product tests or execute the production backfill.

---

### Español

Esta versión conserva tracks útiles con interrupciones GPS acotadas, muestra dónde faltan datos de navegación y excluye esos intervalos de los cálculos de navegación continua.

### Añadido

* GPX sin comprimir admite como máximo dos intervalos aislados superiores a 10 segundos, cada uno de hasta 90 segundos y con una suma de hasta el 5 % de la duración del track, manteniendo los límites de mediana ≤2 s y P95 de rango más cercano ≤5 s. Los rechazos indican los criterios incumplidos sin revelar datos privados del track.
* Las Activities de cualquier origen conservan un resumen derivado de los intervalos sin GPS. My Activities muestra un aviso compacto con su número y duración; los diagnósticos protegidos de Admin muestran solo esos valores agregados.
* El Viewer señala el tiempo sin GPS en el timeline de SOG y junto a la Analysis Window cuando esta solapa un intervalo de la Activity P o C seleccionada. Los tracks registrados se interrumpen en los extremos; una cuerda discontinua independiente y su detalle muestran solo el desplazamiento geométrico neto entre puntos registrados, no una trayectoria navegada.

### Cambiado

* SOG y COG derivados de GPX usan muestras del mismo tramo continuo. Summary y Wind Distance excluyen las cuerdas entre extremos, Avg SOG excluye el tiempo sin GPS y Wind Efficiency no está disponible cuando la ventana solapa un intervalo. Las gráficas de métricas se interrumpen. Durante el replay dentro de un intervalo sin GPS, el marcador afectado permanece atenuado en el último punto registrado con **No GPS data**, y su telemetría actual no está disponible; el reloj compartido y las otras Activities continúan.
* El tratamiento de intervalos sin GPS en el análisis y la presentación también se aplica a Activities de Vakaros con intervalos superiores a 10 segundos. La admisión, el parsing y SOG/COG comunicados por Vakaros no cambian. No se infieren muestras ni trayectorias durante los intervalos sin GPS.

### Nota operativa

Tras el despliegue, el usuario responsable del servicio debe ejecutar primero en modo de prueba y después aplicar la actualización idempotente de resúmenes para las Activities existentes a partir de los tracks normalizados, según el runbook de producción. Esta operación no se ha realizado durante la preparación de la release.

### Issues

- [#218](https://github.com/maxsail-project/tackbar/issues/218) — [#218] Admit plain GPX with isolated gaps and handle temporal gaps across sources

### Validación

El Issue completado registra pruebas focalizadas de implementación y el PASS manual del responsable de producto, incluido un archivo GPX real y privado. El [CI de SonarQube sobre el candidato integrado](https://github.com/maxsail-project/tackbar/actions/runs/45155621601) pasó las pruebas de backend y frontend con cobertura, el typecheck, el análisis con Quality Gate y el build de producción. Durante la preparación se comprobaron la inclusión del Issue completado, la documentación vigente, la coherencia bilingüe, la ausencia de publicación, la correspondencia del cuerpo de la release y el diff final; no se repitieron las pruebas de producto ni se ejecutó la actualización en producción.

---

## v0.7.26 Californian — How interesting. Tell me less.

### English

### Added

* Open the latest published GitHub Release from the version in the public header or from **Release notes** in About TackBar. The header displays **Release notes** when no version is configured. Both links open in a new tab, so the current page and debrief stay open.

### Changed

* Development governance now uses one branch flow for complex work and allows one focused micro-fix per automated failure.

### Issues

- [#215](https://github.com/maxsail-project/tackbar/issues/215) — [#215] Link public release identity and About to latest release notes
- [#214](https://github.com/maxsail-project/tackbar/issues/214) — [#214] Define a single branch flow and per-failure micro-fix rule

### Validation

For #215, 37 focused frontend tests, typecheck and the production build passed. [SonarQube CI on the candidate](https://github.com/maxsail-project/tackbar/actions/runs/44571910123) passed backend and frontend tests with coverage, typecheck, the quality-gated scan and production build. The product owner recorded PASS. Release preparation checked the release range, completed Issues, documentation, bilingual body and diff.

---

### Español

### Añadido

* La versión en la cabecera pública y **Release notes** en About TackBar abren la última release publicada en GitHub. Si no hay una versión configurada, la cabecera muestra **Release notes**. Ambos enlaces abren una pestaña nueva y dejan abierta la página de análisis.

### Cambiado

* La gobernanza de desarrollo establece un único flujo de ramas para trabajos complejos y permite una microcorrección acotada por cada fallo automatizado.

### Issues

- [#215](https://github.com/maxsail-project/tackbar/issues/215) — [#215] Link public release identity and About to latest release notes
- [#214](https://github.com/maxsail-project/tackbar/issues/214) — [#214] Define a single branch flow and per-failure micro-fix rule

### Validación

Para #215 pasaron 37 pruebas focalizadas del frontend, la comprobación de tipos y el build de producción. El [CI de SonarQube sobre el candidato](https://github.com/maxsail-project/tackbar/actions/runs/44571910123) pasó las pruebas de backend y frontend con cobertura, la comprobación de tipos, el Quality Gate y el build de producción. El responsable de producto registró PASS. Durante la preparación se revisaron el rango de la release, los issues completados, la documentación, el cuerpo bilingüe y el diff.

---

## v0.7.25 Californian — The Good, the Bad and the Ugly

### English

This release makes Maneuver Analysis faster to read on mobile: each maneuver shows its wind sector, a descriptive loss band and a compact combined Loss value; the table can be filtered by sector and sorted by Loss; and selecting a row brings the map into view.

### Added

* The Maneuver Analysis table shows each maneuver's wind sector context — **Up**, **Reach**, **Down** or a transition such as **Up→Down** — from its entry and exit course references and the effective TWD at the event center (modelled or **Manual · Viewer**), never as tack/gybe wording. When a TWD reference exists, a sector filter (**All · Up · Reach · Down · Transition**, with counts) narrows the table only.
* Descriptive loss bands: within each Activity's listed maneuvers, the highest-quartile equivalent Loss times are marked **High loss** (filled dot) and the lowest-quartile ones **Low loss** (hollow ring). P and C are classified independently, at least 8 maneuvers with Loss time are required, and a one-line legend explains the markers. Bands describe a distribution within one Activity; they are not a score or a ranking between sailors.
* The table can be sorted by **Loss** as well as by **Time**. Both sortable headers always show their indicator (`⇅` when inactive, `▲`/`▼` when active) and expose `aria-sort`.
* Selecting a maneuver from the table scrolls the page to the map unless the map is already fully visible. Selecting from the timeline does not scroll, and reduced-motion preferences are respected.

### Changed

* Maneuver Analysis columns follow Selected Maneuvers: `P/C · Time · Loss · Rec · SOG (in/min/out) · Δ (°) · Dur · Sector`.
  * Loss is one combined, seconds-first value (`8s · 18 m`).
  * SOG is one `in/min/out kt` value.
  * Rec and Dur show compact seconds.
  * Δ keeps its `ΔHDG`/`ΔCOG` prefix with the `°` unit.
  * Columns size to their content, so more data fits on mobile.
* Selected Maneuvers shows Loss seconds first (`8s · 18 m`).
* The Wind Segments table uses the same table styling as Maneuver Analysis, without behaviour changes.
* Development governance and CI:
  * AI agents may use an opt-in, Issue-scoped continuous delivery mode.
  * Release-preparation Issues created through the API must carry their labels.
  * SonarQube CI also runs on pushes to `feature/**` and `fix/**` branches.

### Issues

- [#208](https://github.com/maxsail-project/tackbar/issues/208) — [#208] Require labels on release-preparation Issues created by API
- [#209](https://github.com/maxsail-project/tackbar/issues/209) — [#209] Define an Issue-scoped continuous delivery mode for AI agents
- [#210](https://github.com/maxsail-project/tackbar/issues/210) — [#210] Run SonarQube CI on pushes to feature and fix branches
- [#211](https://github.com/maxsail-project/tackbar/issues/211) — [#211] Add wind sector, sector filter and loss bands to the Maneuver Analysis table

### Validation

The completed Issues record focused implementation tests and, for #211, product-owner manual acceptance of each increment and of a final review. At candidate `cae2218`, [SonarQube CI](https://github.com/maxsail-project/tackbar/actions/runs/44434784693) passed backend and frontend tests with coverage, frontend typecheck, the quality-gated scan and production build. Release preparation checks Issue completion and commit inclusion, documentation, bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`; it does not repeat product tests. Wind sector context depends on the effective TWD; with modelled hourly wind it is indicative, and without a TWD reference the Sector column reads `—` and the sector filter is absent.

---

### Español

Esta versión hace que Maneuver Analysis se lea más rápido en móvil: cada maniobra muestra su sector de viento, una banda descriptiva de pérdida y un valor de Loss combinado y compacto; la tabla se puede filtrar por sector y ordenar por Loss, y al seleccionar una fila el mapa vuelve a la vista.

### Añadido

* La tabla de Maneuver Analysis muestra el sector de viento de cada maniobra —**Up**, **Reach**, **Down** o una transición como **Up→Down**— a partir de sus referencias de rumbo de entrada y salida y del TWD efectivo en el centro del evento (modelado o **Manual · Viewer**), nunca como virada o trasluchada. Cuando existe una referencia de TWD, un filtro de sector (**All · Up · Reach · Down · Transition**, con recuentos) filtra solo la tabla.
* Bandas descriptivas de pérdida: dentro de las maniobras listadas de cada Activity, los tiempos de Loss equivalentes del cuartil más alto se marcan como **High loss** (punto relleno) y los del cuartil más bajo como **Low loss** (anillo hueco). P y C se clasifican por separado, se necesitan al menos 8 maniobras con Loss time y una leyenda de una línea explica los marcadores. Las bandas describen una distribución dentro de una Activity; no son una puntuación ni un ranking entre regatistas.
* La tabla se puede ordenar por **Loss** además de por **Time**. Las dos cabeceras ordenables muestran siempre su indicador (`⇅` inactiva, `▲`/`▼` activa) y exponen `aria-sort`.
* Al seleccionar una maniobra en la tabla, la página se desplaza hasta el mapa salvo que ya esté completamente visible. La selección desde el timeline no desplaza la página, y se respeta la preferencia de movimiento reducido.

### Cambiado

* Las columnas de Maneuver Analysis siguen a Selected Maneuvers: `P/C · Time · Loss · Rec · SOG (in/min/out) · Δ (°) · Dur · Sector`.
  * Loss es un único valor combinado con los segundos primero (`8s · 18 m`).
  * SOG es un único valor `in/min/out kt`.
  * Rec y Dur muestran segundos compactos.
  * Δ conserva su prefijo `ΔHDG`/`ΔCOG` con la unidad `°`.
  * Las columnas se ajustan a su contenido, de modo que caben más datos en móvil.
* Selected Maneuvers muestra Loss con los segundos primero (`8s · 18 m`).
* La tabla de Wind Segments usa el mismo estilo de tabla que Maneuver Analysis, sin cambios de comportamiento.
* Gobernanza de desarrollo y CI:
  * Los agentes de IA pueden usar un modo de entrega continua opcional, limitado a cada Issue.
  * Los Issues de preparación de release creados por API deben llevar sus labels.
  * El CI de SonarQube también se ejecuta en los pushes a ramas `feature/**` y `fix/**`.

### Issues

- [#208](https://github.com/maxsail-project/tackbar/issues/208) — [#208] Require labels on release-preparation Issues created by API
- [#209](https://github.com/maxsail-project/tackbar/issues/209) — [#209] Define an Issue-scoped continuous delivery mode for AI agents
- [#210](https://github.com/maxsail-project/tackbar/issues/210) — [#210] Run SonarQube CI on pushes to feature and fix branches
- [#211](https://github.com/maxsail-project/tackbar/issues/211) — [#211] Add wind sector, sector filter and loss bands to the Maneuver Analysis table

### Validación

Los Issues completados registran pruebas focalizadas de implementación y, en #211, la aceptación manual del propietario del producto de cada incremento y de una revisión final. En el candidato `cae2218`, [CI SonarQube](https://github.com/maxsail-project/tackbar/actions/runs/44434784693) superó las pruebas de backend y frontend con cobertura, el typecheck del frontend, el análisis con quality gate y el build de producción. La preparación de la versión comprueba el cierre de los Issues y la inclusión de commits, la documentación, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y `git diff --check`; no repite las pruebas de producto. El sector de viento depende del TWD efectivo; con viento modelado horario es orientativo y, sin referencia de TWD, la columna Sector muestra `—` y el filtro de sector no aparece.

---

## v0.7.24 Californian — You Are Here

### English

This release lets an explicit Admin **Enrich Session** recover a missing Session city from any member Activity, not only the one that created the Session.

### Changed

* Admin **Enrich Session** looks up the creator Activity's start position first. If that result is not accepted with a city, it tries the other member Activities' start positions in Session order, with at most one lookup each, and keeps the first accepted result that has a city, recording that Activity as the location source. Acceptance still requires keeping every currently populated geographic field. If no member yields a city, the outcome is the same as before. Weather/marine conditions, automatic new-Session enrichment and match-time city completion are unchanged.

### Issues

- [#206](https://github.com/maxsail-project/tackbar/issues/206) — [#206] Try member Activities for missing city in Admin Enrich Session

### Validation

The completed Issue records focused implementation tests and product-owner acceptance, including a manual Admin Enrich Session check on a real country-only, multi-Activity Session. At candidate `e9b5e62`, [SonarQube CI](https://github.com/maxsail-project/tackbar/actions/runs/44271596894) passed backend and frontend tests with coverage, frontend typecheck, the quality-gated scan and production build. Release preparation checks Issue completion and commit inclusion, documentation, bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`; it does not repeat product tests.

---

### Español

Esta versión permite que la acción explícita **Enrich Session** de Admin recupere la ciudad que falta en una Session a partir de cualquiera de sus Activities, no solo de la que la creó.

### Cambiado

* **Enrich Session** en Admin consulta primero la posición inicial de la Activity creadora. Si ese resultado no se acepta con ciudad, prueba las posiciones iniciales de las demás Activities en el orden de la Session, con una consulta como máximo por cada una, y conserva el primer resultado aceptado que tenga ciudad, registrando esa Activity como origen de la ubicación. La aceptación sigue exigiendo conservar todos los campos geográficos ya poblados. Si ninguna Activity aporta ciudad, el resultado es el mismo que antes. Las condiciones meteorológicas y marinas, el enriquecimiento automático de Sessions nuevas y la completación de ciudad al asociar no cambian.

### Issues

- [#206](https://github.com/maxsail-project/tackbar/issues/206) — [#206] Try member Activities for missing city in Admin Enrich Session

### Validación

El Issue completado registra pruebas focalizadas de implementación y la aceptación del propietario del producto, incluida una comprobación manual de Enrich Session en Admin sobre una Session real con solo país y varias Activities. En el candidato `e9b5e62`, [CI SonarQube](https://github.com/maxsail-project/tackbar/actions/runs/44271596894) superó las pruebas de backend y frontend con cobertura, el typecheck del frontend, el análisis con quality gate y el build de producción. La preparación de la versión comprueba el cierre de los Issues y la inclusión de commits, la documentación, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y `git diff --check`; no repite las pruebas de producto.

---

## v0.7.23 Californian — Between the Lines

### English

This release makes maneuver paths easier to compare, improves Viewer distributions and numeric presentation, and completes missing Session city context when later tracks join.

### Added

* **TRACE** joins the Maneuver Profiles options with spatial paths aligned to each maneuver's entry/exit course bisector. Thin individual paths remain visible when the separate P/C and left/right median paths lack support. A companion table shows the median event `|ΔCOG|` and contributing count for each turn side; groups of one or two are marked indicative. TRACE uses the shared Analysis Window and angle band, and does not infer tack, gybe or wind direction.
* When a later Activity matches an existing Session without a city, TackBar makes one best-effort lookup from that Activity's start position. A city is saved only if the result adds one while retaining every previously populated geographic value; the geographic fields and provenance are replaced together. A Session with a city needs no lookup, and weather/marine conditions are not refreshed by matching.

### Changed

* The VS HEEL semicircle uses a symmetric P/C domain based on the 95% valid-time `|HEEL|`, rounded to 2° bins and bounded to ±10°–±40°, with a coverage-preserving widening rule. Valid HEEL time outside the selected domain still lowers coverage. The TRIM boxplot has regular signed-degree ticks and light reference lines while retaining its statistics and shared axis.
* Viewer analysis and summary tables use proportional tabular numerals; live map readouts retain monospace. Displayed speed uses `kt` and one-decimal SOG, with consistent unit spacing, compact seconds and typographic minus signs. Wind Analysis moves indeterminate upwind-tack time from Sector breakdown to **Time tack unclear** beside the other tack-time rows. Calculations, stored values and API fields are unchanged.
* SonarQube CI now runs frontend typecheck and production build alongside tests and analysis.

### Issues

- [#197](https://github.com/maxsail-project/tackbar/issues/197) — [#197] Fit Heel distribution domain to observed heel
- [#198](https://github.com/maxsail-project/tackbar/issues/198) — [#198] Use a regular reference scale on the TRIM boxplot axis
- [#199](https://github.com/maxsail-project/tackbar/issues/199) — [#199] Complete missing Session city from later matched Activities
- [#201](https://github.com/maxsail-project/tackbar/issues/201) — [#201] Add bisector-aligned spatial maneuver trajectory profiles
- [#202](https://github.com/maxsail-project/tackbar/issues/202) — [#202] Show median turn angle per turn side in TRACE
- [#203](https://github.com/maxsail-project/tackbar/issues/203) — [#203] Define one numeric typography rule for Viewer tables
- [#204](https://github.com/maxsail-project/tackbar/issues/204) — [#204] Align numeric presentation across Viewer sections

### Validation

The completed Issues record focused implementation checks and product-owner acceptance. At candidate `370c2e8`, [SonarQube CI](https://github.com/maxsail-project/tackbar/actions/runs/44195279070) passed backend and frontend tests with coverage, frontend typecheck, the quality-gated scan and production build. Release preparation checks Issue completion and commit inclusion, documentation, bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`; it does not repeat product tests. TRACE spatial medians need at least three supported maneuvers per role and turn side, and turn-side angles are conditioned by the selected angle band. The matched-Activity city completion was accepted with fake-provider tests; behavior against a real Geoapify response and real tracks was not manually verified before release.

---

### Español

Esta versión facilita comparar las trayectorias de maniobras, mejora las distribuciones y la presentación numérica del Viewer, y completa la ciudad de una Session cuando se incorporan tracks posteriores.

### Añadido

* **TRACE** se incorpora a Maneuver Profiles con trayectorias espaciales alineadas con la bisectriz de los rumbos de entrada y salida de cada maniobra. Las trayectorias individuales finas siguen visibles cuando faltan datos para las medianas separadas por P/C y giro izquierdo/derecho. Una tabla muestra la mediana de `|ΔCOG|` por evento y el recuento de cada lado; los grupos de una o dos maniobras se marcan como indicativos. TRACE usa la Analysis Window y el filtro angular compartidos, sin inferir virada, trasluchada ni dirección del viento.
* Cuando una Activity posterior se asocia a una Session existente sin ciudad, TackBar hace una consulta geográfica de mejor esfuerzo desde la posición inicial de esa Activity. Solo guarda la ciudad si el resultado la añade y conserva todos los valores geográficos previamente poblados; los campos y su procedencia se sustituyen juntos. Una Session que ya tiene ciudad no necesita esa consulta, y el matching no actualiza las condiciones meteorológicas o marinas.

### Cambiado

* El semicírculo VS de HEEL usa un dominio simétrico común a P/C basado en el `|HEEL|` del 95% del tiempo válido, redondeado a intervalos de 2° y limitado a ±10°–±40°, con ampliación para conservar la elegibilidad. El tiempo válido fuera del dominio elegido sigue reduciendo la cobertura. El boxplot de TRIM incorpora marcas regulares en grados con signo y líneas de referencia suaves, manteniendo sus estadísticas y eje compartido.
* Las tablas de análisis y resumen del Viewer usan cifras tabulares proporcionales; las lecturas en directo del mapa conservan el tipo monoespaciado. La velocidad visible usa `kt` y SOG con un decimal, con espaciado de unidades, segundos compactos y signo menos tipográfico coherentes. Wind Analysis mueve el tiempo de bordo indeterminado de Sector breakdown a **Time tack unclear**, junto a las otras filas de tiempo por bordo. Los cálculos, valores almacenados y campos de API no cambian.
* CI de SonarQube ejecuta ahora el typecheck y el build de producción del frontend junto con las pruebas y el análisis.

### Issues

- [#197](https://github.com/maxsail-project/tackbar/issues/197) — [#197] Fit Heel distribution domain to observed heel
- [#198](https://github.com/maxsail-project/tackbar/issues/198) — [#198] Use a regular reference scale on the TRIM boxplot axis
- [#199](https://github.com/maxsail-project/tackbar/issues/199) — [#199] Complete missing Session city from later matched Activities
- [#201](https://github.com/maxsail-project/tackbar/issues/201) — [#201] Add bisector-aligned spatial maneuver trajectory profiles
- [#202](https://github.com/maxsail-project/tackbar/issues/202) — [#202] Show median turn angle per turn side in TRACE
- [#203](https://github.com/maxsail-project/tackbar/issues/203) — [#203] Define one numeric typography rule for Viewer tables
- [#204](https://github.com/maxsail-project/tackbar/issues/204) — [#204] Align numeric presentation across Viewer sections

### Validación

Los Issues completados registran pruebas focalizadas de implementación y la aceptación del propietario del producto. En el candidato `370c2e8`, [CI SonarQube](https://github.com/maxsail-project/tackbar/actions/runs/44195279070) superó las pruebas backend y frontend con cobertura, el typecheck del frontend, el análisis con control de calidad y el build de producción. La preparación comprueba el cierre e inclusión de Issues, la documentación, la coherencia bilingüe, la ausencia de publicación, la correspondencia exacta del cuerpo de la release y `git diff --check`; no repite las pruebas del producto. Las medianas espaciales TRACE requieren al menos tres maniobras con evidencia por rol y lado de giro, y los ángulos por lado dependen del filtro angular elegido. La incorporación de la ciudad mediante una Activity asociada se aceptó con pruebas de proveedor simulado; no se verificó manualmente con una respuesta real de Geoapify y tracks reales antes de la release.

---

## v0.7.22 Californian — Gone with the Wind

### English

This release adds wind-relative debriefing to the Session Viewer, makes temporary Session links easier to share, and lets Admin refresh persisted Session location deliberately.

### Added

* A collapsed Wind section uses the effective modelled or explicitly corrected Viewer TWD to show window sector composition, upwind tack context and estimated tack axis, downwind readings, and eligible progress along the wind axis. P/C gain and same-instant gaps are descriptive, with a caution for wide lateral separation; they are not tactical ranking or progress toward a mark. P-referenced wind segments can set the shared Analysis Window. These calculations remain ephemeral Viewer presentation, use canonical track evidence and do not change backend maneuver analytics.
* The Share Session panel displays the same complete temporary `/q/<token>` URL as its QR and offers selectable text and Copy link. The original Session capability is not exposed, and temporary access rules remain unchanged.

### Changed

* Explicit Admin **Enrich Session** now attempts to refresh geography even when location already exists. A usable new snapshot replaces location fields and provenance together only when every previously populated geographic field type remains populated. Failed or less-complete lookups preserve the prior snapshot; automatic new-Session enrichment remains missing-only, and conditions refresh independently.
* Repository guidance and local development documentation were refreshed. CI gained SonarQube analysis and coverage reporting, with Python workflows aligned to 3.14. The completed SonarCloud review also clarified a `pd.NaT` metadata guard and corrected PowerShell validation parsing without changing Activity behavior.

### Issues

- [#191](https://github.com/maxsail-project/tackbar/issues/191) — [#191] Triage and fix open SonarCloud findings on main
- [#192](https://github.com/maxsail-project/tackbar/issues/192) — [#192] Add wind-relative window analysis, progress and detected legs from effective TWD
- [#193](https://github.com/maxsail-project/tackbar/issues/193) — [#193] Show and copy temporary Session share URL alongside QR
- [#195](https://github.com/maxsail-project/tackbar/issues/195) — [#195] Refresh persisted Session location during explicit Admin enrichment

### Validation

The completed Issues record accepted focused implementation checks and product-owner review. At candidate `f7df8664`, [SonarQube CI](https://github.com/maxsail-project/tackbar/actions/runs/43943669233) succeeded, including backend and frontend tests with coverage and the scan; that workflow does not run frontend typecheck or production build. Release preparation verifies Issue completion and commit inclusion, current documentation, bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`. Wind thresholds are provisional; wind-axis gain and gap depend on the effective TWD and become more sensitive to direction error when boats are far apart sideways. Future aggregate wind analysis, automatic TWD estimation and persisted manual wind references remain separate work.

---

### Español

Esta versión incorpora el debriefing relativo al viento en Session Viewer, facilita compartir enlaces temporales de Session y permite a Admin actualizar deliberadamente la ubicación persistida de una Session.

### Añadido

* Una sección Wind plegada por defecto usa la TWD efectiva modelada o corregida explícitamente en el Viewer para mostrar la composición de sectores de la ventana, el contexto de bordos de ceñida y su eje estimado, lecturas de popa y, cuando procede, el avance sobre el eje del viento. La ganancia P/C y las separaciones en los mismos instantes son descriptivas, con una advertencia ante gran separación lateral; no son clasificación táctica ni avance hacia una baliza. Los segmentos de viento referidos a P pueden fijar la Analysis Window compartida. Estos cálculos son presentación efímera del Viewer, usan el track canónico y no cambian la analítica de maniobras del backend.
* El panel Share Session muestra la misma URL temporal completa `/q/<token>` que el QR y ofrece texto seleccionable y Copy link. No expone la capability original de Session y conserva las reglas de acceso temporal.

### Cambiado

* **Enrich Session** explícito en Admin intenta ahora actualizar la geografía aunque ya exista ubicación. Un nuevo conjunto de datos utilizable sustituye conjuntamente los campos de ubicación y su procedencia solo si sigue presente cada tipo de campo geográfico anteriormente poblado. Las consultas fallidas o menos completas conservan los datos anteriores; el enriquecimiento automático de una Session nueva sigue limitado a datos ausentes y la actualización de condiciones es independiente.
* Se actualizaron las guías del repositorio y la documentación de desarrollo local. CI incorpora análisis SonarQube e informes de cobertura, con los workflows Python ajustados a 3.14. La revisión completada de SonarCloud también aclaró una comprobación de `pd.NaT` en metadatos y corrigió el análisis de resultados en PowerShell sin cambiar el comportamiento de Activity.

### Issues

- [#191](https://github.com/maxsail-project/tackbar/issues/191) — [#191] Triage and fix open SonarCloud findings on main
- [#192](https://github.com/maxsail-project/tackbar/issues/192) — [#192] Add wind-relative window analysis, progress and detected legs from effective TWD
- [#193](https://github.com/maxsail-project/tackbar/issues/193) — [#193] Show and copy temporary Session share URL alongside QR
- [#195](https://github.com/maxsail-project/tackbar/issues/195) — [#195] Refresh persisted Session location during explicit Admin enrichment

### Validación

Los Issues completados registran comprobaciones focalizadas de implementación y la revisión aceptada por el propietario del producto. En el candidato `f7df8664`, [CI SonarQube](https://github.com/maxsail-project/tackbar/actions/runs/43943669233) terminó correctamente, incluidas las pruebas backend y frontend con cobertura y el análisis; ese workflow no ejecuta el typecheck ni el build de producción del frontend. La preparación verifica cierre e inclusión de Issues, documentación vigente, coherencia bilingüe, ausencia de publicación, correspondencia exacta del cuerpo de la release y `git diff --check`. Los umbrales de viento son provisionales; la ganancia y separación sobre el eje del viento dependen de la TWD efectiva y son más sensibles a errores de dirección cuando los barcos están muy separados lateralmente. El análisis agregado por tipo de segmento, la estimación automática de TWD y las referencias manuales de viento persistidas son trabajo independiente.

---

## v0.7.21 Californian — Sailing Is the Limit

### English

This release tightens track intake and shared Session identity disclosure while refining Viewer and Admin presentation.

### Changed

* Original and temporary shared Session details omit full Sailor email and internal Sailor ID. A backend-derived `local-part@` fallback and visible-Sailor count preserve Activity identification without changing capability or `ACTIVE`-only visibility rules. Bilingual v0.7.21 participation conditions clarify sporting identity disclosure; version-bound v0.6.5 requests retain their archived conditions and existing `ACTIVE` consent remains valid. The new conditions and agreement version become current when v0.7.21 is deployed.
* Supported track attachments are limited to 16 MiB of received bytes. Vakaros CSV.GZ and VKX.GZ expansion stops at 160 MiB across email, Admin and Reprocess. Oversized supported email attachments receive a controlled, inspectable rejection and eligible senders receive safe, bilingual `file_too_large` feedback. Corrupt or truncated gzip is rejected predictably. The limits do not bound full MIME message fetch memory or guarantee pandas peak RAM use.
* Empty Vakaros CSV timestamps are rejected before Sailor or Activity creation; Activity persistence refuses non-finite or null temporal/spatial metadata without replacing the prior collection.
* TWD and TWS map controls stack at the right edge. Admin historical conditions show the original numeric WMO code, including zero, or unavailable for absent data. Selected-maneuver highlight geometry is reused during playback-only renders; no measured device speedup is claimed.
* GitHub Issue templates were simplified and corrected for release-preparation labels.

### Issues

- [#182](https://github.com/maxsail-project/tackbar/issues/182) — [#182] Expose numeric WMO weather code in Admin historical conditions
- [#183](https://github.com/maxsail-project/tackbar/issues/183) — [#183] Evaluate stacked right-edge TWD and TWS map controls
- [#184](https://github.com/maxsail-project/tackbar/issues/184) — [#184] Investigate redundant selected-maneuver geometry recomputation during replay
- [#187](https://github.com/maxsail-project/tackbar/issues/187) — [#187] Reject null timestamps in Vakaros CSV before persisting an Activity
- [#188](https://github.com/maxsail-project/tackbar/issues/188) — [#188] Bound gzip decompression and inbound attachment size
- [#189](https://github.com/maxsail-project/tackbar/issues/189) — [#189] Minimize Sailor identity exposure in shared Session responses

### Validation

Completed Issues record focused implementation checks and acceptance. At `01e38237`, [frontend CI](https://github.com/maxsail-project/tackbar/actions/runs/42891316322) passed 1,005 tests with 2 skipped, typecheck and production build; [backend CI](https://github.com/maxsail-project/tackbar/actions/runs/42891576995) passed 1,315 tests with 1 skipped. Release preparation checks documentation, Issue completion and commit inclusion, bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`. Earlier pending consent requests beyond v0.6.5 and v0.7.21, if still usable, require terms verification before production activation. The approved `local-part@` fallback may identify a person.

---

### Español

Esta versión refuerza la recepción de tracks y limita los datos de identidad en las Sessions compartidas, además de ajustar la presentación del Viewer y Admin.

### Cambiado

* Las respuestas de Sessions compartidas con acceso original o temporal omiten el correo completo y el ID interno de Sailor. Un identificador abreviado `local-part@` calculado por el backend y el recuento de Sailors visibles mantienen la identificación de Activities sin cambiar las capacidades ni la visibilidad exclusiva de `ACTIVE`. Las condiciones bilingües v0.7.21 aclaran los identificadores deportivos; las solicitudes v0.6.5 conservan sus condiciones archivadas y el consentimiento `ACTIVE` sigue siendo válido. Las nuevas condiciones y la versión del acuerdo pasan a ser actuales al desplegar v0.7.21.
* Los adjuntos de tracks admitidos tienen un límite de 16 MiB recibidos. La expansión de Vakaros CSV.GZ y VKX.GZ se detiene a 160 MiB en correo, Admin y Reprocess. Un adjunto admitido demasiado grande deja un rechazo controlado e inspeccionable y el remitente apto recibe un aviso bilingüe y seguro `file_too_large`. Los gzip dañados o truncados se rechazan de forma controlada. Los límites no acotan la memoria de descarga del mensaje MIME completo ni garantizan la memoria máxima de pandas.
* Los CSV de Vakaros con marcas de tiempo vacías se rechazan antes de crear Sailor o Activity; la persistencia de Activities rechaza metadatos temporales o espaciales nulos o no finitos sin sustituir la colección anterior.
* Los controles TWD y TWS se apilan en el borde derecho del mapa. Las condiciones históricas de Admin muestran el código numérico WMO original, incluido cero, o indisponible si falta. La geometría de la maniobra seleccionada se reutiliza durante renders causados solo por replay; no se afirma una mejora de velocidad medida en dispositivo.
* Se simplificaron las plantillas de Issues de GitHub y se corrigieron las etiquetas de preparación de release.

### Issues

- [#182](https://github.com/maxsail-project/tackbar/issues/182) — [#182] Expose numeric WMO weather code in Admin historical conditions
- [#183](https://github.com/maxsail-project/tackbar/issues/183) — [#183] Evaluate stacked right-edge TWD and TWS map controls
- [#184](https://github.com/maxsail-project/tackbar/issues/184) — [#184] Investigate redundant selected-maneuver geometry recomputation during replay
- [#187](https://github.com/maxsail-project/tackbar/issues/187) — [#187] Reject null timestamps in Vakaros CSV before persisting an Activity
- [#188](https://github.com/maxsail-project/tackbar/issues/188) — [#188] Bound gzip decompression and inbound attachment size
- [#189](https://github.com/maxsail-project/tackbar/issues/189) — [#189] Minimize Sailor identity exposure in shared Session responses

### Validación

Los Issues completados registran pruebas focalizadas de implementación y aceptación. En `01e38237`, [CI frontend](https://github.com/maxsail-project/tackbar/actions/runs/42891316322) superó 1.005 pruebas con 2 omitidas, typecheck y build de producción; [CI backend](https://github.com/maxsail-project/tackbar/actions/runs/42891576995) superó 1.315 pruebas con 1 omitida. La preparación comprueba documentación, cierre e inclusión de Issues, coherencia bilingüe, ausencia de publicación, correspondencia exacta del cuerpo de la release y `git diff --check`. Las solicitudes pendientes de versiones anteriores distintas de v0.6.5 y v0.7.21, si siguen utilizables, requieren comprobar sus condiciones antes de activar en producción. El identificador abreviado `local-part@` aprobado puede identificar a una persona.

---

## v0.7.20 Californian — Blowin' in the Wind (TWS)

### English

The Session Viewer gains a source-aware true wind speed (TWS) reference beside TWD. Historical Weather becomes more compact, and rejected track emails give safer, more actionable feedback.

### Added

* A narrow TWS chip shows whole-knot speed from the persisted modelled-weather sample nearest the Analysis Window midpoint, with the original value, UTC sample time and provider in its detail. Missing or invalid speed remains unavailable; no Gust is shown in TWS.
* The expanded TWS detail provides immediate ±1 kt manual adjustment and Reset. This Viewer-only correction survives Analysis Window changes and detail dismissal; Reset restores the current automatic reference or unavailable state. TWS does not rotate the map or change Activity telemetry.
* Optional hourly Open-Meteo WMO weather codes are preserved through Session persistence and authorized APIs. Existing Sessions without a code remain readable without migration or automatic refresh.

### Changed

* The collapsed Weather cue now shows whole-degree temperature and a justified monochrome condition icon instead of wind and Gust. A missing code can use cloud cover for sky condition only; the expanded historical/modelled Weather detail, including Gust and provenance, remains available.
* Manual TWD status and Reset appear only in expanded detail, keeping the collapsed map controls compact. Map height and overlay spacing were refined.
* Eligible rejected GPX and Vakaros track emails explain controlled validation reasons and corrective actions in English and Spanish, while unclassified failures keep a generic safe notice. Notice eligibility, recipient filtering and at-most-once delivery remain unchanged.
* Validation utilities gained Bash entry points and GitHub Actions summary support.

### Issues

- [#146](https://github.com/maxsail-project/tackbar/issues/146) — [#146] Provide actionable validation reasons in track failure emails
- [#177](https://github.com/maxsail-project/tackbar/issues/177) — [#177] Add ephemeral manual TWS reference beside TWD in Session Viewer
- [#178](https://github.com/maxsail-project/tackbar/issues/178) — [#178] Use modelled weather TWS as Session Viewer wind reference
- [#179](https://github.com/maxsail-project/tackbar/issues/179) — [#179] Compact Session Viewer Weather cue to temperature and sky conditions
- [#180](https://github.com/maxsail-project/tackbar/issues/180) — [#180] Move TWD manual status and Reset into expanded detail

### Validation

The completed Issues record accepted implementation work and focused checks. At `46ca4b1`, GitHub Actions [frontend run 42140269901](https://github.com/maxsail-project/tackbar/actions/runs/42140269901) passed the complete test suite, typecheck and production build; [backend run 42140258290](https://github.com/maxsail-project/tackbar/actions/runs/42140258290) passed the full regression. Those full runs precede the test-only fix at `9451250`. During release preparation, all seven focused validation-script tests passed at `9451250` under WSL Ubuntu. Preparation also checks Issue completion and commit inclusion, documentation and bilingual consistency, publication absence, exact release-body correspondence and `git diff --check`. Future wind sources, persistent manual Session observations and wind-dependent analytics remain separate work. Existing Sessions are not automatically backfilled with weather codes.

---

### Español

Session Viewer incorpora una referencia de velocidad del viento real (TWS) con procedencia junto a TWD. El resumen de Weather histórico ocupa menos espacio y los correos de rechazo de tracks ofrecen información más útil y segura.

### Añadido

* Un control TWS compacto muestra la velocidad en nudos enteros de la muestra meteorológica modelada persistida más cercana al punto medio de la Analysis Window; el detalle conserva el valor original, la hora UTC y el proveedor. Una velocidad ausente o inválida sigue sin estar disponible; TWS no muestra Gust.
* El detalle expandido de TWS permite ajustes manuales inmediatos de ±1 kt y Reset. Esta corrección exclusiva del Viewer persiste al cambiar la Analysis Window o cerrar el detalle; Reset restaura la referencia automática actual o el estado no disponible. TWS no gira el mapa ni modifica la telemetría de la Activity.
* Los códigos meteorológicos WMO horarios y opcionales de Open-Meteo se conservan en la persistencia de Session y las API autorizadas. Las Sessions existentes sin código siguen siendo legibles sin migración ni actualización automática.

### Cambiado

* El resumen plegado de Weather muestra ahora la temperatura en grados enteros y un icono monocromo justificado en lugar de viento y Gust. Si falta el código, la nubosidad solo puede indicar el estado del cielo; el detalle histórico/modelado expandido, incluidos Gust y procedencia, sigue disponible.
* El estado manual y Reset de TWD aparecen solo en el detalle expandido, manteniendo compactos los controles del mapa. Se ajustaron la altura del mapa y el espacio entre controles.
* Los correos de rechazo de GPX y Vakaros elegibles explican motivos de validación controlados y acciones correctivas en español e inglés; los fallos sin clasificar mantienen un aviso genérico seguro. La elegibilidad, el filtrado de destinatarios y el envío con un máximo de un intento no cambian.
* Las utilidades de validación incorporan puntos de entrada Bash y resúmenes de GitHub Actions.

### Issues

- [#146](https://github.com/maxsail-project/tackbar/issues/146) — [#146] Provide actionable validation reasons in track failure emails
- [#177](https://github.com/maxsail-project/tackbar/issues/177) — [#177] Add ephemeral manual TWS reference beside TWD in Session Viewer
- [#178](https://github.com/maxsail-project/tackbar/issues/178) — [#178] Use modelled weather TWS as Session Viewer wind reference
- [#179](https://github.com/maxsail-project/tackbar/issues/179) — [#179] Compact Session Viewer Weather cue to temperature and sky conditions
- [#180](https://github.com/maxsail-project/tackbar/issues/180) — [#180] Move TWD manual status and Reset into expanded detail

### Validación

Los Issues completados registran trabajo de implementación aceptado y comprobaciones focalizadas. En `46ca4b1`, el [run frontend 42140269901](https://github.com/maxsail-project/tackbar/actions/runs/42140269901) de GitHub Actions superó la suite completa de pruebas, typecheck y build de producción; el [run backend 42140258290](https://github.com/maxsail-project/tackbar/actions/runs/42140258290) superó la regresión completa. Esos runs completos preceden a la corrección exclusiva de tests en `9451250`. Durante la preparación de la release, las siete pruebas focalizadas de los scripts de validación pasaron en `9451250` bajo WSL Ubuntu. La preparación también comprueba cierre e inclusión de Issues, coherencia documental y bilingüe, ausencia de publicación, correspondencia exacta del cuerpo de la release y `git diff --check`. Las futuras fuentes de viento, observaciones manuales persistentes de Session y la analítica dependiente del viento son trabajo independiente. Las Sessions existentes no reciben códigos meteorológicos mediante actualización automática.

---

## v0.7.19 Californian — Follow the Wind (TWD)

### English

The Session Viewer follows a time-aware modelled wind reference and permits a temporary Viewer correction. This release also improves track admission, personal and Admin presentation, and JSON metadata write safety.

### Added

* The Viewer selects the nearest usable persisted modelled wind direction to the Analysis Window midpoint, retaining source time and provenance. It rounds the map bearing to 5° and shows an explicit unavailable state when no reference exists. ±5° controls, Reset and deliberate map-rotation gestures use one ephemeral Manual · Viewer correction; gestures snap circularly to 5° and preserve the prior mode when the snapped angle is unchanged. This is presentation only: current analytics do not consume TWD or the Viewer correction.
* Personal TackBar presents Last Session first and collapsible history, Activity and Boat sections. Initial Primary selection favors the Activity with the greatest accumulated temporal overlap with other visible Activities.
* Plain GPX admission now requires median adjacent UTC interval ≤2 s, nearest-rank P95 ≤5 s and every gap ≤10 s. Controlled manual-upload diagnostics list all failed temporal criteria without exposing private track content.

### Changed

* TWD and Weather details close on outside interaction throughout the Viewer and open mutually exclusively. The selected maneuver map-focus action and compact weather gust presentation were aligned with their existing contracts.
* Admin refreshes entity details after section navigation and exposes complete, safe persisted-record diagnostics without bearer secrets. Critical JSON metadata collections publish complete individual files through atomic replacement; grant recovery persists consent evidence before `ACTIVE` and remains bounded by the current cycle. This does not provide a transaction across files, tracks or external effects.
* Linux GitHub Actions workflows now cover full backend and frontend validation with JUnit summaries and a PowerShell launcher.

### Issues

- [#156](https://github.com/maxsail-project/tackbar/issues/156) — [#156] Harden JSON metadata writes against interruption and verify persistence boundaries
- [#158](https://github.com/maxsail-project/tackbar/issues/158) — [#158] Fix incomplete persisted-record coverage in Admin Diagnostic JSON
- [#159](https://github.com/maxsail-project/tackbar/issues/159) — [#159] Refresh stale Admin entity details after switching sections
- [#161](https://github.com/maxsail-project/tackbar/issues/161) — [#161] Select initial Primary by maximum temporal overlap
- [#163](https://github.com/maxsail-project/tackbar/issues/163) — [#163] Define Session wind-reference sources, precedence and provenance
- [#164](https://github.com/maxsail-project/tackbar/issues/164) — [#164] Orient Session Viewer by wind reference with modelled weather and manual override
- [#170](https://github.com/maxsail-project/tackbar/issues/170) — [#170] Reorganize My TackBar with Last Session and collapsed sections
- [#171](https://github.com/maxsail-project/tackbar/issues/171) — [#171] Enforce minimum temporal quality for plain GPX ingestion
- [#172](https://github.com/maxsail-project/tackbar/issues/172) — [#172] Unify TWD and weather detail dismissal in Session Viewer
- [#173](https://github.com/maxsail-project/tackbar/issues/173) — [#173] Enable gesture-based TWD correction with circular 5-degree snap

### Validation

The completed Issues record focused implementation tests and product-owner acceptance. On candidate `a57971f`, GitHub Actions frontend run 41896338228 passed tests, typecheck and production build; backend run 41896324223 passed the full regression. These are prior candidate validation results, not tests rerun during release preparation. Preparation checks Issue completion and commit inclusion, documentation and bilingual entry consistency, publication absence, metadata correspondence and `git diff --check`. Residual limits include no cross-resource transaction or automatic recovery, no verified OVH backup restore, and no separately recorded desktop physical gesture check. Future wind sources and TWD-dependent analytics remain separate work.

---

### Español

Session Viewer sigue una referencia temporal de viento modelado y permite una corrección temporal en el Viewer. Esta release también mejora la admisión de tracks, la presentación personal y de Admin, y la seguridad de escritura de metadatos JSON.

### Añadido

* El Viewer selecciona la dirección de viento modelado persistido válida más cercana al punto medio de la Analysis Window, conservando hora y procedencia. Redondea la orientación del mapa a 5° y muestra un estado no disponible cuando falta la referencia. Los controles ±5°, Reset y los gestos deliberados de rotación comparten una única corrección efímera Manual · Viewer; el gesto se ajusta circularmente a 5° y conserva el modo anterior si el ángulo final no cambia. Es una presentación: la analítica actual no utiliza TWD ni la corrección del Viewer.
* Personal TackBar muestra primero Last Session y secciones plegables de Sessions, Activities y Boats. La selección inicial de Primary favorece la Activity con mayor solapamiento temporal acumulado con otras Activities visibles.
* La admisión de GPX sin comprimir exige intervalo UTC adyacente mediano ≤2 s, P95 de rango más cercano ≤5 s y cada salto ≤10 s. Los diagnósticos controlados de carga manual enumeran todos los criterios temporales incumplidos sin exponer el track privado.

### Cambiado

* Los detalles TWD y Weather se cierran al interactuar fuera de ellos en cualquier lugar del Viewer y se abren de forma excluyente. El enfoque del mapa al seleccionar una maniobra y la ráfaga en el resumen meteorológico se ajustaron a sus contratos existentes.
* Admin actualiza el detalle de entidades tras navegar entre secciones y muestra diagnósticos completos y seguros de los registros persistidos sin secretos bearer. Las colecciones críticas de metadatos JSON publican archivos individuales completos mediante reemplazo atómico; la recuperación del consentimiento persiste la evidencia antes del estado `ACTIVE` y queda limitada al ciclo actual. Esto no ofrece transacciones entre archivos, tracks y efectos externos.
* Los workflows Linux de GitHub Actions cubren ahora la validación completa de backend y frontend con resúmenes JUnit y un lanzador PowerShell.

### Issues

- [#156](https://github.com/maxsail-project/tackbar/issues/156) — [#156] Harden JSON metadata writes against interruption and verify persistence boundaries
- [#158](https://github.com/maxsail-project/tackbar/issues/158) — [#158] Fix incomplete persisted-record coverage in Admin Diagnostic JSON
- [#159](https://github.com/maxsail-project/tackbar/issues/159) — [#159] Refresh stale Admin entity details after switching sections
- [#161](https://github.com/maxsail-project/tackbar/issues/161) — [#161] Select initial Primary by maximum temporal overlap
- [#163](https://github.com/maxsail-project/tackbar/issues/163) — [#163] Define Session wind-reference sources, precedence and provenance
- [#164](https://github.com/maxsail-project/tackbar/issues/164) — [#164] Orient Session Viewer by wind reference with modelled weather and manual override
- [#170](https://github.com/maxsail-project/tackbar/issues/170) — [#170] Reorganize My TackBar with Last Session and collapsed sections
- [#171](https://github.com/maxsail-project/tackbar/issues/171) — [#171] Enforce minimum temporal quality for plain GPX ingestion
- [#172](https://github.com/maxsail-project/tackbar/issues/172) — [#172] Unify TWD and weather detail dismissal in Session Viewer
- [#173](https://github.com/maxsail-project/tackbar/issues/173) — [#173] Enable gesture-based TWD correction with circular 5-degree snap

### Validación

Los Issues completados registran pruebas focalizadas de implementación y aceptación del propietario del producto. En el candidato `a57971f`, el run frontend 41896338228 de GitHub Actions superó pruebas, typecheck y build de producción; el run backend 41896324223 superó la regresión completa. Son resultados previos del candidato, no pruebas repetidas durante la preparación. La preparación comprueba cierre e inclusión de Issues, coherencia documental y bilingüe, ausencia de publicación, correspondencia de metadatos y `git diff --check`. Los límites residuales incluyen la ausencia de transacción entre recursos y recuperación automática, ninguna restauración de backup OVH verificada y ninguna comprobación física de gesto en escritorio registrada por separado. Las futuras fuentes de viento y la analítica dependiente de TWD son trabajo independiente.

---

## v0.7.18 Californian — On the Line

### English

Adds Activity-owned Vakaros start observations and a bounded Session Viewer interpretation of them. Personal TackBar gains Boat and Activity context management, with focused map and Admin refinements.

### Added

* VKX/VKX.GZ ingestion preserves source-ordered Race Timer, Line Position and Shift Angle observations on the originating Activity. Explicit reprocessing replaces these collections while preserving Activity and Session identity. Protected Admin Activity detail shows a read-only VKX row inventory and separate persisted counts.
* The Viewer infers navigable Session Starts from visible Activities' timer-zero observations. The SOG timeline marks those Starts and supports seeking, map focus and range brushing. The map reconstructs ephemeral PIN/BOAT line context from recorded positions; it does not claim an official race start or committee line.
* Personal TackBar supports Sailor-owned Boats, an optional default Boat, per-Activity Boat and descriptive Device edits, and optional Sailor name editing. Compact Viewer selectors identify Activities by Boat, Device or Sailor with stable disambiguation.

### Changed

* Map bearing gains incremental direction controls; the compact DIR control and map navigation are simplified. Primary track and replay boat markers appear above Comparison where they overlap.
* Admin shows current Boat/Device context and Boat-aware search. Shared Session reads continue to enforce capability, consent and ACTIVE-only visibility, including Boat metadata and the exposed timer/line observations.

### Issues

- [#151](https://github.com/maxsail-project/tackbar/issues/151) — [#151] Persist VKX Race Timer and Line Position records on Activities
- [#152](https://github.com/maxsail-project/tackbar/issues/152) — [#152] Preserve VKX Shift Angle observations on Activities
- [#153](https://github.com/maxsail-project/tackbar/issues/153) — [#153] Explore race-timer and start-line observations in Session Viewer
- [#154](https://github.com/maxsail-project/tackbar/issues/154) — [#154] Add ±5° controls to map bearing indicator
- [#155](https://github.com/maxsail-project/tackbar/issues/155) — [#155] Enable per-Activity Boat context editing and compact track identification
- [#157](https://github.com/maxsail-project/tackbar/issues/157) — [#157] Align Primary/Comparison track and boat stacking
- [#160](https://github.com/maxsail-project/tackbar/issues/160) — [#160] Simplify map overlay with compact DIR-only navigation

### Validation

Completed Issues record focused backend/frontend tests, typecheck and build checks, code review and selected product-owner manual checks during implementation. #151 records private real-VKX parsing/persistence and Admin inspection; #152 records synthetic Shift Angle tests and explicitly accepted absence of positive real-hardware `0x06` evidence. #153 records accepted residual spatial-boundary and multi-Atlas field-validation risks. These are prior implementation results, not checks rerun during release preparation. Release preparation verifies Issue state and commit inclusion, documentation consistency, the bilingual entry and `git diff --check`; it does not claim a full product regression.

---

### Español

Añade observaciones Vakaros de salida asociadas a cada Activity y una interpretación acotada en Session Viewer. Personal TackBar incorpora gestión del contexto Boat y Activity, junto con ajustes del mapa y Admin.

### Añadido

* La ingesta VKX/VKX.GZ conserva en la Activity original las observaciones Race Timer, Line Position y Shift Angle en orden de origen. El reprocesamiento explícito sustituye estas colecciones sin cambiar la identidad de Activity o Session. El detalle protegido de Admin muestra un inventario VKX de solo lectura y recuentos persistidos separados.
* El Viewer infiere Session Starts navegables a partir de las observaciones de temporizador a cero de las Activities visibles. La línea temporal SOG marca esas salidas y permite buscar el instante, centrar el mapa y seleccionar un rango arrastrando. El mapa reconstruye contexto efímero de línea PIN/BOAT a partir de posiciones registradas; no afirma una salida oficial ni una línea del comité.
* Personal TackBar permite Boats propios del Sailor, un Boat predeterminado opcional, editar Boat y Device descriptivo por Activity, y editar el nombre opcional del Sailor. Los selectores compactos identifican Activities por Boat, Device o Sailor con desambiguación estable.

### Cambiado

* La orientación del mapa incorpora controles de giro incremental; se simplifican el control compacto DIR y la navegación. El track y el marcador de replay de Primary aparecen encima de Comparison cuando se superponen.
* Admin muestra el contexto Boat/Device actual y permite buscar por Boat. Las lecturas compartidas de Session siguen aplicando capability, consentimiento y visibilidad solo de Activities ACTIVE, incluidos metadatos Boat y las observaciones de temporizador/línea expuestas.

### Issues

- [#151](https://github.com/maxsail-project/tackbar/issues/151) — [#151] Persist VKX Race Timer and Line Position records on Activities
- [#152](https://github.com/maxsail-project/tackbar/issues/152) — [#152] Preserve VKX Shift Angle observations on Activities
- [#153](https://github.com/maxsail-project/tackbar/issues/153) — [#153] Explore race-timer and start-line observations in Session Viewer
- [#154](https://github.com/maxsail-project/tackbar/issues/154) — [#154] Add ±5° controls to map bearing indicator
- [#155](https://github.com/maxsail-project/tackbar/issues/155) — [#155] Enable per-Activity Boat context editing and compact track identification
- [#157](https://github.com/maxsail-project/tackbar/issues/157) — [#157] Align Primary/Comparison track and boat stacking
- [#160](https://github.com/maxsail-project/tackbar/issues/160) — [#160] Simplify map overlay with compact DIR-only navigation

### Validación

Los Issues completados registran pruebas backend/frontend focalizadas, comprobaciones de tipos y build, revisión de código y algunas comprobaciones manuales del propietario durante la implementación. #151 registra parsing/persistencia de un VKX real privado e inspección en Admin; #152 registra pruebas sintéticas de Shift Angle y la ausencia aceptada de evidencia positiva `0x06` de hardware real. #153 registra riesgos residuales aceptados de límites espaciales y validación de campo con varios Atlas. Son resultados previos de implementación, no pruebas repetidas durante la preparación. La preparación verifica el estado e inclusión de los Issues, la coherencia documental, la entrada bilingüe y `git diff --check`; no afirma una regresión completa del producto.

---

## v0.7.17 Californian — The Shape of a Turn

### English

Makes individual maneuver inspection clearer in the Session Viewer while
keeping typical Primary/Comparison profiles separate. It also includes focused
dependency and reliability fixes.

### Added

* A compact Selected Maneuvers strip between the map and Analysis Window keeps
  the latest and previous distinct selections. Both can highlight supported
  track geometry around their event centers on the map. Selection still uses
  one shared replay clock; the replay speed now starts at x5.
* The Analysis Window uses a compact P/C table for whole-window Avg SOG, Max
  SOG, Distance, Dominant COG and maneuver counts. Missing analytics remain
  unavailable rather than being counted as zero.

### Changed

* Maneuver Analysis is a separate, initially collapsed event/evidence section.
  Maneuver Profiles is an initially expanded section after Track Analysis,
  retaining the SOG/COG/HEEL typical curves, angular filter and signal Insights.
  The Insights use aligned comparison tables with descriptive numerical
  differences. The compact mobile Analysis Window header retains its drag
  instruction.
* Frontend dependency remediation updates Vite to 8.2.4 and source-map-js to
  1.2.2. Viewer tests also declare jsdom 30.1.3 as a development dependency.
  The backend manifest requires `certifi>=2026.10.19` for future installations
  and deployments that include this release.
* Focused fixes bound COG turn crossings to the central window, avoid
  quadratic Vakaros filename matching, make production deployment reject a
  failed worktree inspection, and declare explicit Admin button types.

### Issues

- [#140](https://github.com/maxsail-project/tackbar/issues/140) — [#140] Review MANEUVERS table and chart disclosure hierarchy
- [#129](https://github.com/maxsail-project/tackbar/issues/129) — [#129] Remediate confirmed frontend dependency vulnerabilities from October 2026 security audit
- [#145](https://github.com/maxsail-project/tackbar/issues/145) — [#145] Remediate vulnerable certifi CA bundle in production

### Validation

Completed #140 records product-owner manual PASS for the Viewer presentation
and focused automated passes reported during development. Completed #129
records zero High findings in its reported `npm audit`, frontend tests with
773 passed and 2 skipped, typecheck/build passes, a clean product-owner
`npm ci`/build, and manual frontend smoke PASS. Two Moderate Vitest findings
remained outside #129. Completed #145 records human-operated production
mitigation with `certifi==2026.10.23`, dependency and HTTPS checks, backend
health after restart, and GPX email processing PASS. Its repository manifest
floor was separately accepted after dependency-resolution checks; backend
tests and `pip-audit` were not run for that manifest change. These are
recorded implementation/operational results, not checks rerun during release
preparation. No full regression is claimed.

Maneuver events remain neutral candidates; no tack/gybe classification,
automatic P/C pairing or performance ranking is introduced. The certifi floor
does not change historical release tags or establish that this release has
been deployed. On rollback or restore, verify the installed CA bundle version.

---

### Español

Aclara la inspección de maniobras individuales en el Session Viewer y mantiene
separados los perfiles típicos de Primary/Comparison. Incluye además
correcciones puntuales de dependencias y fiabilidad.

### Añadido

* Una franja compacta Selected Maneuvers entre el mapa y Analysis Window
  conserva la última selección y la anterior distinta. Ambas pueden resaltar
  en el mapa la geometría respaldada del track alrededor del centro del evento.
  La selección conserva un único reloj de replay, cuya velocidad inicial pasa
  a x5.
* Analysis Window usa una tabla compacta P/C con Avg SOG, Max SOG, Distance,
  Dominant COG y número de maniobras de toda la ventana. La analítica ausente
  sigue mostrándose como no disponible, no como cero.

### Cambiado

* Maneuver Analysis es una sección separada de eventos y evidencia, cerrada al
  inicio. Maneuver Profiles se abre al inicio después de Track Analysis y
  conserva las curvas típicas SOG/COG/HEEL, el filtro angular y los Insights
  por señal. Los Insights usan tablas comparativas alineadas con diferencias
  numéricas descriptivas. La cabecera móvil compacta de Analysis Window
  conserva la instrucción de arrastre.
* La corrección de dependencias frontend actualiza Vite a 8.2.4 y
  source-map-js a 1.2.2. Las pruebas del Viewer declaran además jsdom 30.1.3
  como dependencia de desarrollo. El manifiesto backend exige
  `certifi>=2026.10.19` para futuras instalaciones y despliegues que incluyan
  esta release.
* Correcciones puntuales limitan los cruces COG a la ventana central, evitan
  coste cuadrático al reconocer nombres de archivo Vakaros, hacen que el
  despliegue rechace un fallo al inspeccionar el worktree y declaran tipos
  explícitos en botones de Admin.

### Issues

- [#140](https://github.com/maxsail-project/tackbar/issues/140) — [#140] Review MANEUVERS table and chart disclosure hierarchy
- [#129](https://github.com/maxsail-project/tackbar/issues/129) — [#129] Remediate confirmed frontend dependency vulnerabilities from October 2026 security audit
- [#145](https://github.com/maxsail-project/tackbar/issues/145) — [#145] Remediate vulnerable certifi CA bundle in production

### Validación

El #140 completado registra PASS manual del propietario para la presentación
del Viewer y pruebas automatizadas focalizadas aprobadas durante el desarrollo.
El #129 completado registra cero hallazgos High en el `npm audit` informado,
773 pruebas frontend aprobadas y 2 omitidas, typecheck/build aprobados, un
`npm ci` y build limpios del propietario y PASS manual de la interfaz. Dos
hallazgos Moderate de Vitest quedaron fuera del #129. El #145 completado
registra mitigación manual en producción con `certifi==2026.10.23`,
comprobaciones de dependencias y HTTPS, salud del backend tras reinicio y
PASS del procesamiento de GPX por correo. Su límite de versión en el
manifiesto fue aceptado por separado tras comprobaciones de resolución de
dependencias; no se ejecutaron pruebas backend ni `pip-audit` para ese cambio.
Son resultados registrados de implementación y operación, no pruebas repetidas
durante la preparación. No se afirma una regresión completa.

Los eventos siguen siendo candidatos neutrales: no se añade clasificación de
viradas/trasluchadas, emparejamiento automático P/C ni ranking de rendimiento.
El límite de certifi no modifica tags históricos ni demuestra que esta release
se haya desplegado. Al volver a una versión anterior o restaurar el sistema,
hay que verificar la versión instalada del paquete de certificados.

---

## v0.7.16 Californian — Every Turn Tells a Story

### English

Adds one integrated chart comparing typical Primary/Comparison maneuver
profiles to the Session Viewer. Sailors can compare supported SOG, relative
course-turn COG and absolute-magnitude HEEL curves, with signal-specific
maneuver insights. The
profiles describe observed signals; they do not classify tack/gybe or rank
performance.

### Added

* The reusable individual-profile foundation extracts SOG, circular COG and
  signed HEEL from original canonical samples around each existing maneuver
  center (`t=0`, ±25 seconds). Profiles are clipped to the shared Analysis
  Window, preserve source cadence and values, and keep missing values and gaps
  explicit. They do not add a standalone individual-profile chart or persist
  duplicated profile curves.
* One chart below the Maneuvers table compares independent Primary and
  Comparison typical curves on the fixed −25s to +25s axis. Its SOG option keeps
  knots, COG shows circular-safe oriented relative course change, and HEEL shows
  absolute `|HEEL|` magnitude. A shared adjustable `|ΔCOG|` band filters both
  roles. Raw median and smoothed curves retain supported gaps and incomplete
  populations rather than filling unsupported evidence.
* Signal-specific Insights summarize supported SOG entry, minimum, exit and
  profile recovery; COG turn angle, midpoint and duration; and HEEL entry,
  central typical-magnitude variation and exit. These remain descriptive
  summaries and do not change maneuver detection or event-table metrics.

### Issues

- [#11](https://github.com/maxsail-project/tackbar/issues/11) — [#11] Add normalized individual maneuver profiles
- [#12](https://github.com/maxsail-project/tackbar/issues/12) — [#12] Add aggregate P/C maneuver comparison and typical profiles

### Validation

Completed #12 records product-owner PASS OK, local evaluation with real sailing
tracks, a focused SOG/COG/HEEL component suite with **26/26 passed**, and a
production build including TypeScript checking. `git diff --check` also passed;
the reported Vite chunk-size warning was non-blocking. #11 was reviewed as the
raw-profile foundation integrated with #12; no separate exhaustive #11 test
campaign is claimed. These are recorded implementation results, not tests
rerun during release preparation. No full regression run or physical-tablet
usability validation is claimed.

COG profiles show relative course change and remain unavailable when entry and
exit do not establish an unambiguous orientation, including zero or 180°
change. HEEL insights use absolute inclination magnitude; HEEL variation is a
central typical-magnitude change, not peak excursion or a side transition.
Events remain neutral maneuver candidates: tack/gybe classification, P/C event
pairing and performance ranking are out of scope. No production deployment is
claimed.

---

### Español

Añade un único gráfico integrado de perfiles típicos de maniobras para Primary
y Comparison en el Session Viewer. Permite comparar curvas respaldadas de SOG,
COG relativo de giro y magnitud absoluta de HEEL, junto con Insights por señal.
Los perfiles describen señales observadas; no clasifican viradas/trasluchadas
ni ordenan el rendimiento.

### Añadido

* La base reutilizable de perfiles individuales extrae SOG, COG circular y HEEL
  con signo de muestras canónicas originales alrededor del centro existente de
  cada maniobra (`t=0`, ±25 segundos). Los perfiles se limitan al Analysis
  Window compartido, conservan cadencia y valores de origen, y mantienen
  explícitos los datos ausentes y los gaps. No añade un gráfico individual
  independiente ni persiste curvas duplicadas.
* Un gráfico debajo de la tabla Maneuvers compara curvas típicas independientes
  de Primary y Comparison en el eje fijo de −25s a +25s. SOG conserva los nudos,
  COG muestra el cambio de rumbo relativo orientado con geometría circular y
  HEEL muestra la magnitud absoluta `|HEEL|`. Una banda ajustable común de
  `|ΔCOG|` filtra ambos roles. Las curvas de mediana bruta y suavizada conservan
  gaps y poblaciones incompletas sin rellenar evidencia no respaldada.
* Los Insights por señal resumen entrada, mínimo, salida y recuperación de
  perfil de SOG; ángulo, punto medio y duración del giro COG; y entrada,
  variación de magnitud típica central y salida de HEEL. Son resúmenes
  descriptivos y no cambian la detección de maniobras ni las métricas de la
  tabla de eventos.

### Issues

- [#11](https://github.com/maxsail-project/tackbar/issues/11) — [#11] Add normalized individual maneuver profiles
- [#12](https://github.com/maxsail-project/tackbar/issues/12) — [#12] Add aggregate P/C maneuver comparison and typical profiles

### Validación

El #12 completado registra PASS OK del propietario, evaluación local con tracks
reales, una suite focalizada de componentes SOG/COG/HEEL con **26/26 pruebas
aprobadas** y build de producción con comprobación TypeScript. También pasó
`git diff --check`; el aviso informado sobre el tamaño del chunk de Vite no
bloqueaba. El #11 se revisó como la base de perfiles brutos integrada con el
#12; no se afirma una campaña exhaustiva independiente de pruebas para #11.
Son resultados registrados durante la implementación, no pruebas repetidas
durante la preparación. No se afirma una regresión completa ni validación de
usabilidad en tablet física.

Los perfiles COG muestran el cambio de rumbo relativo y quedan indisponibles
si la entrada y salida no establecen una orientación inequívoca, incluido un
cambio de 0° o 180°. Los Insights HEEL usan magnitud absoluta de inclinación;
la variación HEEL representa un cambio de magnitud típica central, no una
excursión máxima ni transición de banda. Los eventos siguen siendo candidatos
neutrales: clasificación de viradas/trasluchadas, emparejamiento de eventos P/C
y ranking de rendimiento quedan fuera del alcance. No se afirma despliegue en
producción.

---

## v0.7.15 Californian — Mail Feedback

### English

Adds safe, actionable feedback for selected track-email failures and makes the
human support contact clear in every automated TackBar email. The established
single-supported-track intake and consent/access behavior remain in force.

### Added

* Eligible senders receive a generic bilingual notice when OVH rejects a mail
  containing multiple supported tracks or when one supported track has a
  confidently classified parser/validation failure. Notices contain no account
  details or access links, do not create a Sailor or change consent, and are
  reserved at most once per provider message before SMTP. Uncertain or failed
  sends are not retried automatically.
* All automated consent request, welcome, Session-result and technical failure
  emails include the same bilingual contact footer and direct replies to
  `hello@tackbar.eu`; `share@tackbar.eu` remains the track submission mailbox.

### Issues

- [#136](https://github.com/maxsail-project/tackbar/issues/136) — [#136] Notify senders of unprocessable track emails and clarify support contact

### Validation

The completed #136 is contained in the release range. Its recorded selective
validation reports 324 passed, a further regression run with 124 passed and 1
skipped, and a final technical-notice suite with 35 passed. These are reported
implementation results, not tests rerun during release preparation. Live OVH
delivery and operator smoke validation remain deferred; this entry does not
claim production delivery or deployment.

The release review confirmed the current ingestion and consent specifications
describe the accepted behavior. It also reconciled the README's published
release identity. No dependencies changed. The release preparation ran
documentation consistency and whitespace checks; it did not run a product test
suite.

Technical notices apply only to confidently classified actionable failures;
generic malformed mail and infrastructure failures do not qualify. A usable
outer `From` address is not authenticated, and the pilot accepts residual
forged-sender backscatter risk. Multiple supported attachments continue to be
rejected; multi-attachment processing is not included.

---

### Español

Añade feedback seguro y accionable para ciertos fallos de correo con tracks y
aclara el contacto humano en todos los emails automáticos de TackBar. Se
mantienen la ingesta establecida de un único track soportado y las reglas de
consentimiento/acceso.

### Añadido

* Los remitentes elegibles reciben un aviso genérico bilingüe cuando OVH
  rechaza un correo con varios tracks soportados o cuando un track soportado
  tiene un fallo de análisis/validación clasificado con certeza. Los avisos no
  incluyen datos de cuenta ni enlaces de acceso, no crean un Sailor ni cambian
  el consentimiento, y reservan como máximo un intento por mensaje del
  proveedor antes de SMTP. Los envíos fallidos o inciertos no se reintentan
  automáticamente.
* Todos los emails automáticos de solicitud de consentimiento, bienvenida,
  resultado de Session y fallo técnico incluyen el mismo pie bilingüe y dirigen
  las respuestas a `hello@tackbar.eu`; `share@tackbar.eu` sigue siendo el buzón
  para enviar tracks.

### Issues

- [#136](https://github.com/maxsail-project/tackbar/issues/136) — [#136] Notify senders of unprocessable track emails and clarify support contact

### Validación

El #136 completado está incluido en el rango de la release. Su validación
selectiva registrada informa de 324 pruebas aprobadas, otra ejecución de
regresión con 124 aprobadas y 1 omitida, y una suite final de avisos técnicos
con 35 aprobadas. Son resultados comunicados durante la implementación; no se
repitieron durante la preparación. La entrega real por OVH y la comprobación
operativa siguen aplazadas; esta entrada no afirma entrega ni despliegue en
producción.

La revisión confirmó que las especificaciones actuales de ingesta y
consentimiento describen el comportamiento aceptado. También actualizó en el
README la identidad de la última release publicada. No cambiaron dependencias.
La preparación ejecutó comprobaciones de coherencia documental y whitespace;
no ejecutó una suite de pruebas del producto.

Los avisos técnicos se limitan a fallos accionables clasificados con certeza;
el correo malformado genérico y los fallos de infraestructura no califican. Una
dirección `From` utilizable no está autenticada y el piloto acepta un riesgo
residual de mensajes falsificados. Los correos con varios tracks soportados
siguen rechazándose; no se incluye el procesamiento de múltiples tracks.

---

## v0.7.14 Californian — GPX & Maneuver Analytics

### English

Adds plain GPX to the existing track pipeline and protected Admin uploads for
operators, then makes reduced-evidence maneuver analytics available alongside
the existing heading-based detector. Email remains the normal Sailor sharing
channel; analytical comparison remains limited to two Activities.

### Added

* Plain `.gpx` intake through OVH email and Admin normalizes GPS/UTC samples
  into the existing Activity track model. SOG and circular COG are derived
  from real positions and elapsed time; missing HDG and other sensor values
  remain absent. Originals and Sailor-scoped exact-byte Activity reuse use the
  common ingestion pipeline.
* Protected Admin → Ingestions → **Upload track** accepts one supported file
  up to 16 MiB for an explicitly selected existing `ACTIVE` Sailor, using that
  Sailor's default Boat. Durable acceptance starts request-independent work
  with truthful Pending/Processing/Processed/Failed feedback and related
  Activity/Session navigation. Manual uploads have genuine `admin_upload`
  provenance and send no automatic emails, including on manual-source Reprocess.
* Maneuver analytics selects HIGH when canonical HDG supports the existing
  detector, including available zero-event results. Otherwise LOW uses usable
  canonical COG + SOG with the accepted Phases detector; insufficient evidence
  remains explicitly unavailable. Available artifacts carry one selected mode
  and the actual signal basis.
* The Viewer shows role-aware **HIGH evidence / LOW evidence** above the
  maneuver table, with a touch/keyboard-accessible explanation. Mode-specific
  ΔHDG and ΔCOG values distinguish heading change from course-over-ground
  change. Evidence describes maneuver detection, not general track quality or
  guaranteed accuracy. Admin can inspect persisted mode and artifact currency.

### Changed

* Cooperating ingestion writers share cross-process exclusion. Accepted manual
  work survives browser navigation; abandoned work after worker/backend exit
  becomes inspectable failed/interrupted work with preserved original and
  explicit Reprocess, without automatic retry. This is not transactional crash
  rollback or exclusion for every persistence service.
* Shared maneuver algorithm version 7 makes v6 artifacts stale. Established
  authorized analytics paths regenerate them lazily; deployment does not run
  a bulk recalculation. SOG-based measures remain independently nullable.
* My TackBar places Sessions with usable links before unavailable history,
  keeping newest-first sailing order and deterministic ties within each group.
  Admin runtime Open links consistently request a new browser context with
  opener/referrer protections, preserving Admin navigation.
* Current ingestion/analytics guidance, bilingual project overview/roadmap and
  operational upload/recovery notes are reconciled with accepted delivery.

### Issues

- [#32](https://github.com/maxsail-project/tackbar/issues/32) — [#32] GPX ingestion
- [#130](https://github.com/maxsail-project/tackbar/issues/130) — [#130] Admin Ingestions: direct track file upload with explicit Sailor, provenance and notification semantics
- [#112](https://github.com/maxsail-project/tackbar/issues/112) — [#112] Introduce dual High/Low maneuver detection and validate reduced-evidence mode
- [#113](https://github.com/maxsail-project/tackbar/issues/113) — [#113] Expose HIGH evidence / LOW evidence for maneuver analytics in the Session Viewer
- [#127](https://github.com/maxsail-project/tackbar/issues/127) — Order My TackBar Sessions by availability, then newest first
- [#128](https://github.com/maxsail-project/tackbar/issues/128) — Review and standardize Admin Open-link behavior across sections

### Validation

The six Issues are closed as completed and their delivered commits are in the
18-commit range from v0.7.13 to the preparation target. Prior #130 reports
record 330 backend checks passed with one skipped, 151 parser/storage/Viewer
API checks and 180 frontend checks passed, typecheck/build and real-backend
browser checks. Its separate Linux gate reports 103 passed with no skips,
including POSIX fork ownership. Offline channel checks used two real GPX
fixtures, representative CSV/CSV.GZ and synthetic VKX/VKX.GZ; the owner also
accepted an actual VKX upload and GPX repeat-file reuse. Real VKX export/size
coverage is not exhaustive. #112 records 404 backend and 264 frontend checks
passed for integration, followed by focused fixes and owner acceptance.
These are attributed implementation reports, not preparation reruns.

Preparation additionally ran eight focused frontend files: **235 tests passed**,
plus the production build including TypeScript checking. The existing headless
browser check passed for original and temporary Viewer routes, including
keyboard/touch help interaction and 320/375/768px layouts. Documentation,
canonical Issue lists, bilingual structure, exact publication-body equivalence,
whitespace, dependency diff and remote-state checks cover the preparation.
No dependencies changed. A full product regression was not run.

GPX accepts one track/one nonempty segment and rejects adjacent time gaps over
10 seconds, compressed GPX and unsupported XML; extensions are not mapped.
LOW is sensitive to noise/cadence and can miss gradual turns, including the
known ESP29375 P02 cases near 12:19:30 and 12:33:42 UTC. It is not equivalent
to HIGH and does not classify tacks/gybes. The first real production OVH GPX
receipt and release-specific upload checks are later operator confirmations;
offline mail simulation and Admin success do not establish production receipt.
Use the production runbook for manual interruption recovery and lazy artifact
regeneration. These notes assert no production functional validation.

---

### Español

Añade GPX sin comprimir al pipeline de tracks y carga protegida en Admin para
operadores, además de analítica de maniobras con evidencia reducida junto al
detector basado en heading. El email sigue siendo el canal habitual del Sailor
y la comparación analítica sigue limitada a dos Activities.

### Añadido

* La ingesta de `.gpx` sin comprimir por email OVH y Admin normaliza muestras
  GPS/UTC al modelo de track existente. SOG y COG circular se derivan de
  posiciones reales y tiempo transcurrido; HDG y otros sensores ausentes no se
  inventan. Originales y reutilización exacta por bytes para el mismo Sailor
  utilizan el pipeline común.
* Admin protegido → Ingestions → **Upload track** admite un archivo soportado
  de hasta 16 MiB para un Sailor existente `ACTIVE` seleccionado explícitamente,
  con su Boat por defecto. La aceptación durable activa trabajo independiente
  de la petición, con estados Pending/Processing/Processed/Failed y navegación
  a Activity/Session. La procedencia es `admin_upload` real y no se envían emails
  automáticos, tampoco al reprocesar originales de carga manual.
* La analítica prefiere HIGH cuando HDG canónico permite ejecutar el detector
  existente, incluso con cero eventos. Si no está disponible, LOW usa COG + SOG
  canónicos utilizables con el detector Phases aceptado; evidencia insuficiente
  sigue siendo unavailable. Cada artefacto disponible conserva un modo
  seleccionado y las señales realmente utilizadas.
* El Viewer muestra **HIGH evidence / LOW evidence** por rol sobre la tabla,
  con explicación accesible por toque/teclado. ΔHDG y ΔCOG distinguen cambio de
  heading de cambio de rumbo sobre el fondo. La evidencia describe detección
  de maniobras, no calidad global ni precisión garantizada. Admin permite
  inspeccionar el modo persistido y la vigencia del artefacto.

### Cambiado

* Los escritores cooperantes de ingesta comparten exclusión entre procesos.
  El trabajo manual aceptado continúa al navegar; tras la salida del worker o
  backend, el trabajo abandonado queda failed/interrupted, con original y
  Reprocess explícito, sin reintento automático. No aporta rollback
  transaccional ni exclusión para todos los servicios de persistencia.
* La versión compartida 7 invalida artefactos v6 y las rutas analíticas
  autorizadas los regeneran bajo demanda; el despliegue no recalcula todo.
  Las métricas basadas en SOG conservan su disponibilidad independiente.
* My TackBar coloca Sessions con enlace utilizable antes del historial no
  disponible, manteniendo orden de navegación más reciente y desempates
  deterministas en cada grupo. Los enlaces Open de Admin solicitan un nuevo
  contexto con protecciones opener/referrer, conservando Admin.
* Se concilian las especificaciones de ingesta/analítica, la presentación y
  roadmap bilingües y las instrucciones operativas de carga/recuperación.

### Issues

- [#32](https://github.com/maxsail-project/tackbar/issues/32) — [#32] GPX ingestion
- [#130](https://github.com/maxsail-project/tackbar/issues/130) — [#130] Admin Ingestions: direct track file upload with explicit Sailor, provenance and notification semantics
- [#112](https://github.com/maxsail-project/tackbar/issues/112) — [#112] Introduce dual High/Low maneuver detection and validate reduced-evidence mode
- [#113](https://github.com/maxsail-project/tackbar/issues/113) — [#113] Expose HIGH evidence / LOW evidence for maneuver analytics in the Session Viewer
- [#127](https://github.com/maxsail-project/tackbar/issues/127) — Order My TackBar Sessions by availability, then newest first
- [#128](https://github.com/maxsail-project/tackbar/issues/128) — Review and standardize Admin Open-link behavior across sections

### Validación

Los seis Issues están cerrados como completed y sus commits están en el rango
de 18 commits desde v0.7.13 al objetivo de preparación. Los informes previos
de #130 registran 330 checks backend aprobados y uno omitido, 151 checks de
parser/storage/API del Viewer y 180 frontend aprobados, typecheck/build y
pruebas de navegador con backend real. Su gate Linux separado registra 103
aprobados sin omisiones, incluida propiedad de locks tras fork POSIX. Las
pruebas offline usaron dos GPX reales, CSV/CSV.GZ representativos y VKX/VKX.GZ
sintéticos; el propietario también aceptó una carga VKX real y reutilización
de GPX idéntico. La cobertura de variantes/tamaños VKX reales no es exhaustiva.
#112 registra 404 checks backend y 264 frontend aprobados en integración,
seguidos de correcciones focalizadas y aceptación del propietario. Son
informes de implementación atribuidos, no nuevas ejecuciones de preparación.

La preparación ejecutó además ocho archivos frontend focalizados: **235 tests
aprobados**, más build de producción con comprobación TypeScript. El check
existente de navegador headless aprobó las rutas original y temporal, ayuda
por teclado/toque y layouts de 320/375/768px. Los checks
de preparación cubren documentación, títulos canónicos de Issues, estructura
bilingüe, igualdad exacta del cuerpo de publicación, whitespace, diff de
dependencias y estado remoto. No cambian dependencias. No se ejecutó una
regresión completa del producto.

GPX admite un track/un segmento no vacío y rechaza saltos temporales superiores
a 10 segundos, GPX comprimido y XML no soportado; no mapea extensiones. LOW
es sensible a ruido/cadencia y puede omitir giros graduales, incluidos los
casos ESP29375 P02 próximos a 12:19:30 y 12:33:42 UTC. No equivale a HIGH ni
clasifica viradas/trasluchadas. La primera recepción GPX real por OVH en
producción y las comprobaciones de carga específicas son confirmaciones
operativas posteriores; simulación offline y éxito en Admin no prueban esa
recepción. El runbook explica recuperación manual y regeneración bajo demanda.
Estas notas no afirman validación funcional de producción.

---

## v0.7.13 Californian — Finding Our Bearings

### English

Adds optional Session place and historical conditions to the collaborative
debrief, makes additional boats visible as map context, and helps sailors find
their own Sessions. This release also clarifies public project identity and
operational provenance without expanding the two-Activity analysis model.

### Added

* A newly created Session can persist its best-effort geographic context and
  hourly historical/modelled weather and marine conditions. Admin can inspect
  the persisted values and explicitly enrich one Session; failed or partial
  provider responses do not block track ingestion or Session creation. Normal
  Viewer and Personal reads use persisted context without provider requests.
* The original and temporary Session Viewers show a compact conditions cue
  selected near the Analysis Window midpoint, with available detail on demand.
  Additional visible Activities appear as passive fleet context on the map,
  clipped to the window and synchronized with replay. An explicit Compare
  action can select a contextual Activity as Comparison while Primary stays
  selected; Summary, charts and maneuver comparison still use at most two.
* Personal TackBar identifies Sessions by city or country and sailing date,
  adds a compact sailing-time and sailor-count line, optional persisted wind
  and temperature context, location/date search, and direct opening of an
  available Session. Unavailable Sessions remain visible without bypassing
  shared access checks.
* Public Session Viewer and Personal TackBar headers provide an About panel
  with project, pilot, contact, source and license information. Where build
  metadata is available, the exact deployed release tag and Californian family
  appear beneath the public logo and within About. Admin remains separate.

### Changed

* Session location uses the best available city, then country, then the
  existing date fallback across Viewer, Personal TackBar and Admin. Geoapify
  results with only a supported country, region or country code can now be
  persisted without inventing a city; Admin enrichment preserves any existing
  usable geographic context.
* Current functional specifications now have a domain index and a focused
  agent reading route. Repository Issue Forms guide product increments and
  release preparation, and the Release Preparer has explicit authority for
  evidence-based release documentation reconciliation. These governance
  changes do not introduce product behavior or a publication/deployment gate.

### Fixed

* Admin distinguishes an ingestion that created an Activity from one that
  reused an existing Activity, with a safe unknown state for older records.
  Reuse remains a successfully processed outcome, not a failure or discard.

### Issues

- [#60](https://github.com/maxsail-project/tackbar/issues/60) — [#60] Show whether a processed ingestion created or reused an Activity in Admin
- [#99](https://github.com/maxsail-project/tackbar/issues/99) — [#99] Standardize GitHub Issue forms and documentation-impact classification
- [#100](https://github.com/maxsail-project/tackbar/issues/100) — [#100] Give Release Preparer authority to reconcile release documentation
- [#104](https://github.com/maxsail-project/tackbar/issues/104) — Add fleet context to two-boat comparison
- [#106](https://github.com/maxsail-project/tackbar/issues/106) — Add geographic context to Session identity
- [#107](https://github.com/maxsail-project/tackbar/issues/107) — Add persisted historical weather context to Sessions
- [#108](https://github.com/maxsail-project/tackbar/issues/108) — Improve Personal TackBar Session recognition
- [#115](https://github.com/maxsail-project/tackbar/issues/115) — Refine Personal TackBar with compact weather context and search
- [#116](https://github.com/maxsail-project/tackbar/issues/116) — [#116] Add consistent public About and deployed release identity
- [#118](https://github.com/maxsail-project/tackbar/issues/118) — [#118] Show best available Session location (city or country)
- [#119](https://github.com/maxsail-project/tackbar/issues/119) — [#119] Consolidate current TackBar specifications and simplify documentation governance

### Validation

The completed product Issues record focused backend and frontend regressions,
frontend typecheck/build checks, and manual acceptance as applicable. #104
records 93 focused frontend tests and four-Activity manual validation; #115
records 17 backend Personal tests and 22 focused frontend tests; #116 records
27 focused frontend tests and mobile visual acceptance; #118 records focused
backend and frontend integration checks plus a real country-only Session
verification. #99, #100 and #119 record documentation/governance reviews.
These implementation checks were reported before release preparation; a full
product regression was not rerun as part of this documentation-only preparation.

Release preparation verified the release range and completed-Issue
traceability, reconciled release-relevant documentation, checked bilingual
release notes and publication-body equivalence, and ran final diff, whitespace
and remote publication-state checks. No dependencies changed.

Historical conditions are optional and may be incomplete. A later Activity
joining a Session does not automatically refresh persisted context; Admin
offers explicit enrichment. The known Viewer compact-gust and maneuver-table
map-focus questions remain under open review and are not claimed as delivered
changes here.

---

## v0.7.13 Californian — Encontrando nuestro rumbo

### Español

Añade lugar y condiciones históricas opcionales a la Session para el debrief
colaborativo, muestra otros barcos como contexto del mapa y facilita encontrar
las Sessions propias. También aclara la identidad pública del proyecto y la
procedencia operativa sin ampliar el análisis de dos Activities.

### Añadido

* Una Session recién creada puede conservar su contexto geográfico y sus
  condiciones horarias meteorológicas y marinas históricas/modeladas mediante
  enriquecimiento de mejor esfuerzo. Admin permite inspeccionarlas y enriquecer
  una Session explícitamente; respuestas fallidas o parciales no bloquean la
  ingesta ni la creación de la Session. Las lecturas normales de Viewer y
  Personal usan los datos guardados sin consultar a los proveedores.
* Los Viewers original y temporal muestran una indicación compacta de
  condiciones elegidas cerca del punto medio del Analysis Window, con detalle
  disponible al abrirla. Otras Activities visibles aparecen como contexto
  pasivo de flota en el mapa, recortadas a la ventana y sincronizadas con el
  replay. Compare permite elegir una Activity contextual como Comparison sin
  cambiar Primary; Summary, charts y maniobras siguen analizando como máximo dos.
* Personal TackBar identifica Sessions por ciudad o país y fecha de navegación;
  añade horario, número de navegantes, contexto opcional de viento y temperatura
  guardado, búsqueda por lugar/fecha y apertura directa de Sessions disponibles.
  Las Sessions no disponibles siguen visibles sin eludir el acceso compartido.
* Las cabeceras públicas del Session Viewer y Personal TackBar ofrecen About
  con información del proyecto, piloto, contacto, código fuente y licencia.
  Cuando existen metadatos de build, el tag exacto de la release desplegada y
  la familia Californian aparecen debajo del logo público y dentro de About.
  Admin permanece separado.

### Cambiado

* La ubicación de la Session utiliza primero ciudad, después país y finalmente
  la fecha como alternativa existente en Viewer, Personal TackBar y Admin.
  Ahora se puede guardar una respuesta Geoapify con solo país, región o código
  de país admitido sin inventar ciudad; Admin conserva cualquier contexto
  geográfico utilizable al enriquecer.
* Las especificaciones funcionales actuales tienen ahora un índice por dominio
  y una ruta de lectura enfocada para agentes. Los formularios de Issues guían
  los incrementos de producto y la preparación de releases, y Release Preparer
  dispone de autoridad explícita para reconciliar documentación con evidencia.
  Estos cambios de gobernanza no introducen comportamiento de producto ni una
  nueva puerta de publicación o despliegue.

### Corregido

* Admin distingue una ingesta que creó una Activity de otra que reutilizó una
  Activity existente, con estado desconocido seguro para registros antiguos.
  La reutilización sigue siendo un resultado procesado, no un fallo ni descarte.

### Issues

- [#60](https://github.com/maxsail-project/tackbar/issues/60) — [#60] Show whether a processed ingestion created or reused an Activity in Admin
- [#99](https://github.com/maxsail-project/tackbar/issues/99) — [#99] Standardize GitHub Issue forms and documentation-impact classification
- [#100](https://github.com/maxsail-project/tackbar/issues/100) — [#100] Give Release Preparer authority to reconcile release documentation
- [#104](https://github.com/maxsail-project/tackbar/issues/104) — Add fleet context to two-boat comparison
- [#106](https://github.com/maxsail-project/tackbar/issues/106) — Add geographic context to Session identity
- [#107](https://github.com/maxsail-project/tackbar/issues/107) — Add persisted historical weather context to Sessions
- [#108](https://github.com/maxsail-project/tackbar/issues/108) — Improve Personal TackBar Session recognition
- [#115](https://github.com/maxsail-project/tackbar/issues/115) — Refine Personal TackBar with compact weather context and search
- [#116](https://github.com/maxsail-project/tackbar/issues/116) — [#116] Add consistent public About and deployed release identity
- [#118](https://github.com/maxsail-project/tackbar/issues/118) — [#118] Show best available Session location (city or country)
- [#119](https://github.com/maxsail-project/tackbar/issues/119) — [#119] Consolidate current TackBar specifications and simplify documentation governance

### Validación

Los Issues de producto completados registran regresiones enfocadas de backend
y frontend, typecheck/build de frontend y aceptación manual según corresponda.
#104 registra 93 tests de frontend y validación manual con cuatro Activities;
#115 registra 17 tests de Personal en backend y 22 de frontend; #116 registra
27 tests de frontend y aceptación visual móvil; #118 registra comprobaciones
enfocadas de integración backend/frontend y una Session real solo con país.
#99, #100 y #119 registran revisiones de documentación y gobernanza. Esas
comprobaciones de implementación se notificaron antes de esta preparación; no
se repitió una regresión completa del producto para esta preparación documental.

La preparación verificó el rango de commits y la trazabilidad de Issues
completados, reconcilió la documentación relevante, comprobó las notas
bilingües y la equivalencia del cuerpo de publicación, y ejecutó revisiones
finales de diff, espacios y estado remoto de publicación. No cambiaron las
dependencias.

Las condiciones históricas son opcionales y pueden ser incompletas. Una
Activity añadida después a una Session no actualiza automáticamente el contexto
guardado; Admin permite enriquecerlo explícitamente. Las cuestiones conocidas
del gust compacto y del foco del mapa desde la tabla de maniobras siguen bajo
revisión abierta y no se presentan aquí como cambios entregados.

---

## v0.7.12 Californian — Signal Analytics & Individual Analysis (Published and technically deployed)

### English

Deepens the collaborative debrief with clearer, lighter signal views, richer
time-weighted HEEL/TRIM evidence and a new per-sailor HEEL × SOG view inside
Individual Analysis.

### Added

* VS now includes a signed HEEL semicircular distribution based on represented
  time, with fixed `[-20°, +20°)` geometry, 2° bins, explicit signed guides and
  aligned Primary/Comparison scaling without assigning sailing meaning to the
  HEEL sign.
* VS now includes a signed TRIM boxplot using represented-time-weighted
  quartiles, median and Tukey whiskers. Primary and Comparison share one signed
  scale, and outlier/statistical detail remains available through accessible
  SVG markup without adding a dense visible statistics block.
* Each selected Activity in Individual Analysis now includes its own native-SVG
  HEEL × SOG represented-time density map below the SOG + COG chart. It uses
  actual UTC intervals and Analysis Window clipping, fixed signed HEEL bins,
  shared SOG geometry and intensity comparison, Activity color identity and an
  explicit low-coverage state without overlaying Primary and Comparison.

### Changed

* The main SOG and COG time-series now use focused native-SVG raw and smoothed
  signal views. SOG uses a centered time-weighted trend; COG uses a circular-safe
  centered time-weighted mean and explicit 0°/360° wrap breaks. Both retain the
  shared Analysis Window and playback cursor while removing chart-local zoom,
  Reset and tooltip interaction.
* HEEL now uses a native-SVG stepped signal built from UTC-aligned 2-second
  represented-time buckets, while TRIM uses a native-SVG signed raw trace with
  presentation-only point reduction. Both preserve gaps, the signed zero
  reference, shared playback time and Comparison-before-Primary rendering.
* Signal charts preserve Primary/Comparison readability through deterministic
  render order and equal visual weight for equivalent roles; Activity identity
  remains color-based. SOG and COG raw/smoothed configuration remains
  centralized, with smoothed traces aligned to opacity `0.6`.
* Summary keeps its eight-row structure but now reports independent positive
  and negative represented-time-weighted medians for HEEL and TRIM. Zero belongs
  to neither sign group, gaps over 1.5 seconds are not bridged, and Summary
  Distance now displays the existing accumulated distance in whole metres.
* Individual Analysis keeps one combined SOG + COG chart per Activity but now
  renders it in native SVG using the accepted SOG and circular-safe COG signal
  semantics. The Analysis Window remains the only temporal selector and each
  Activity/Sailor retains an independent presentation.
* Existing canonical telemetry, map, replay, maneuver analytics, Activity,
  Session, consent, capability, backend/API and persistence semantics remain
  unchanged outside the completed Viewer increments.

### Fixed

* SOG and COG smoothed traces now use the same partial opacity in the main
  comparison charts and Individual Analysis, reducing excess visual weight in
  dense overlap without changing signal calculations, path geometry, stroke
  widths, colors or draw order.

### Issues

- [#73](https://github.com/maxsail-project/tackbar/issues/73) — [#73] Fix Primary rendering hierarchy in metric time-series
- [#88](https://github.com/maxsail-project/tackbar/issues/88) — [#88] PoC native-SVG SOG time-series signal viewer
- [#89](https://github.com/maxsail-project/tackbar/issues/89) — [#89] PoC native-SVG raw + circular-smoothed COG time-series
- [#90](https://github.com/maxsail-project/tackbar/issues/90) — [#90] PoC native-SVG stepped HEEL time-series
- [#91](https://github.com/maxsail-project/tackbar/issues/91) — [#91] Migrate TRIM time-series to native SVG
- [#92](https://github.com/maxsail-project/tackbar/issues/92) — [#92] Add signed HEEL semicircular distribution to VS
- [#93](https://github.com/maxsail-project/tackbar/issues/93) — [#93] Add time-weighted signed TRIM P/C boxplot to VS
- [#94](https://github.com/maxsail-project/tackbar/issues/94) — [#94] Use signed HEEL/TRIM medians and display Distance in metres
- [#95](https://github.com/maxsail-project/tackbar/issues/95) — [#95] Migrate Individual Analysis SOG + COG time-series to native SVG
- [#96](https://github.com/maxsail-project/tackbar/issues/96) — [#96] Add HEEL vs SOG time-weighted density map to Individual Analysis
- [#97](https://github.com/maxsail-project/tackbar/issues/97) — Fix SOG and COG smoothed trace opacity

### Validation

Before release preparation, Issues #73 and #88–#97 recorded implementation
acceptance and manual validation PASS. Their recorded automated validation
covered focused Summary, VS, signal-chart, Individual Analysis, Analysis Window
and Session Viewer regressions, frontend typecheck, frontend production build
and `git diff --check` as applicable. Issue #96 additionally recorded 33 direct
density/Individual Analysis tests, a 112-test focused Viewer regression and an
11-test final density calculation rerun. No dependencies were added or removed.

Release preparation performed release-range and completed-Issue
reconciliation, documentation consistency, bilingual release-entry and
publication-body equivalence review, final diff and whitespace checks, and
repository/remote publication-state verification. The implementation checks
were not rerun during this documentation-only preparation.

At release preparation, production deployment remained pending. The existing
production-build large-chunk advisory was non-blocking, and no tag, GitHub
Release or production deployment was part of release preparation.

### Post-release status

v0.7.12 was published and its release-triggered production deployment completed
successfully. Workflow run `38796545799` resolved and deployed the exact
`v0.7.12` release tag at SHA
`92227bff34e132a214526db5fbf209b6dc3f7410`; the deployment health check passed.
This establishes publication and technical deployment only. A separate manual
functional validation PASS for the v0.7.12 production features is not recorded.

---

## v0.7.12 Californian — Analítica de señales y análisis individual (Publicada y desplegada técnicamente)

### Español

Profundiza el debrief colaborativo con vistas de señal más claras y ligeras,
evidencia temporal más rica de HEEL/TRIM y una nueva vista HEEL × SOG por
navegante dentro de Individual Analysis.

### Añadido

* VS incluye ahora una distribución semicircular de HEEL con signo basada en
  tiempo representado, geometría fija `[-20°, +20°)`, bins de 2°, guías con
  signo explícitas y escala Primary/Comparison alineada sin asignar significado
  náutico al signo de HEEL.
* VS incluye ahora un boxplot de TRIM con signo que usa cuartiles, mediana y
  bigotes de Tukey ponderados por tiempo representado. Primary y Comparison
  comparten una escala con signo, y el detalle estadístico y de outliers sigue
  disponible mediante markup SVG accesible sin añadir un bloque visual denso.
* Cada Activity seleccionada en Individual Analysis incluye ahora su propio
  mapa de densidad HEEL × SOG en SVG nativo debajo del chart SOG + COG. Usa
  intervalos UTC reales y recorte exacto al Analysis Window, bins fijos de HEEL
  con signo, geometría e intensidad SOG compartidas, identidad de color de la
  Activity y un estado explícito de baja cobertura sin superponer Primary y
  Comparison.

### Cambiado

* Las series temporales principales de SOG y COG usan ahora vistas focalizadas
  en SVG nativo con señal raw y suavizada. SOG usa una tendencia centrada
  ponderada por tiempo; COG usa una media centrada, ponderada por tiempo y
  circularmente segura con cortes explícitos en el cruce 0°/360°. Ambas
  conservan el Analysis Window y el cursor de replay compartidos y eliminan el
  zoom local, Reset y la interacción de tooltip del chart.
* HEEL usa ahora una señal escalonada en SVG nativo construida con buckets
  absolutos UTC de 2 segundos ponderados por tiempo, mientras TRIM usa un trazo
  raw con signo en SVG nativo y reducción solo de presentación. Ambos conservan
  gaps, referencia cero con signo, tiempo de replay compartido y renderizado de
  Comparison antes de Primary.
* Los charts de señal preservan la legibilidad Primary/Comparison mediante un
  orden de renderizado determinista y el mismo peso visual para roles
  equivalentes; la identidad de Activity sigue dependiendo del color. La
  configuración raw/suavizada de SOG y COG permanece centralizada, con los
  trazos suavizados alineados a opacidad `0.6`.
* Summary conserva su estructura de ocho filas, pero informa ahora medianas
  positivas y negativas independientes, ponderadas por tiempo representado,
  para HEEL y TRIM. Cero no pertenece a ninguno de los grupos de signo, no se
  salvan gaps superiores a 1.5 segundos y Distance muestra ahora la distancia
  acumulada existente en metros enteros.
* Individual Analysis mantiene un chart combinado SOG + COG por Activity, pero
  ahora lo renderiza en SVG nativo usando las semánticas de señal SOG aceptadas
  y COG circularmente seguras. El Analysis Window sigue siendo el único selector
  temporal y cada Activity/navegante conserva una presentación independiente.
* Las semánticas existentes de telemetría canónica, mapa, replay, analítica de
  maniobras, Activity, Session, consentimiento, capability, backend/API y
  persistencia permanecen sin cambios fuera de los incrementos Viewer
  completados.

### Corregido

* Los trazos suavizados de SOG y COG usan ahora la misma opacidad parcial en los
  charts principales de comparación e Individual Analysis, reduciendo el peso
  visual excesivo en solapes densos sin cambiar cálculos de señal, geometría de
  paths, grosores, colores ni orden de renderizado.

### Issues

- [#73](https://github.com/maxsail-project/tackbar/issues/73) — [#73] Fix Primary rendering hierarchy in metric time-series
- [#88](https://github.com/maxsail-project/tackbar/issues/88) — [#88] PoC native-SVG SOG time-series signal viewer
- [#89](https://github.com/maxsail-project/tackbar/issues/89) — [#89] PoC native-SVG raw + circular-smoothed COG time-series
- [#90](https://github.com/maxsail-project/tackbar/issues/90) — [#90] PoC native-SVG stepped HEEL time-series
- [#91](https://github.com/maxsail-project/tackbar/issues/91) — [#91] Migrate TRIM time-series to native SVG
- [#92](https://github.com/maxsail-project/tackbar/issues/92) — [#92] Add signed HEEL semicircular distribution to VS
- [#93](https://github.com/maxsail-project/tackbar/issues/93) — [#93] Add time-weighted signed TRIM P/C boxplot to VS
- [#94](https://github.com/maxsail-project/tackbar/issues/94) — [#94] Use signed HEEL/TRIM medians and display Distance in metres
- [#95](https://github.com/maxsail-project/tackbar/issues/95) — [#95] Migrate Individual Analysis SOG + COG time-series to native SVG
- [#96](https://github.com/maxsail-project/tackbar/issues/96) — [#96] Add HEEL vs SOG time-weighted density map to Individual Analysis
- [#97](https://github.com/maxsail-project/tackbar/issues/97) — Fix SOG and COG smoothed trace opacity

### Validación

Antes de preparar la release, los Issues #73 y #88–#97 registraron aceptación
de implementación y validación manual PASS. Su validación automatizada
registrada cubrió regresiones focalizadas de Summary, VS, charts de señal,
Individual Analysis, Analysis Window y Session Viewer, typecheck frontend, build
de producción frontend y `git diff --check` según correspondía. El Issue #96
registró además 33 tests directos de densidad/Individual Analysis, una regresión
Viewer focalizada de 112 tests y una ejecución final de 11 tests del cálculo de
densidad. No se añadieron ni eliminaron dependencias.

La preparación de la release comprobó el rango de release y la reconciliación
de Issues completados, la consistencia documental, la entrada bilingüe y la
equivalencia del cuerpo de publicación, el diff final y los espacios en blanco,
y el estado del repositorio, del remoto y de publicación. Los checks de
implementación no se volvieron a ejecutar durante esta preparación solo
documental.

En el momento de preparar la release, el despliegue en producción seguía
pendiente. El aviso existente de chunks grandes en el build de producción era
no bloqueante y la preparación no incluía ningún tag, GitHub Release ni
despliegue a producción.

### Estado posterior a la release

v0.7.12 fue publicada y su despliegue en producción activado por la release
terminó correctamente. La ejecución `38796545799` del workflow resolvió y
desplegó el tag exacto `v0.7.12` en el SHA
`92227bff34e132a214526db5fbf209b6dc3f7410`; el health check del despliegue pasó.
Esto establece únicamente la publicación y el despliegue técnico. No consta un
PASS separado de validación funcional manual de las funcionalidades v0.7.12 en
producción.

---

## v0.7.11 Californian — Admin Operational Clarity (Release-ready — production validation pending)

### English

Improves day-to-day Admin clarity by identifying the deployed release,
correcting quaternion telemetry evidence and separating inbound email timing
from sailing and processing time.

### Added

* Production release builds now inject the exact deployed release tag into the
  frontend, and Admin shows it in the existing header. Local development and
  test builds preserve the previous header without an empty separator when no
  release tag is available.

### Fixed

* Activity technical-track evidence now reports `QUATERNION` as one logical
  available telemetry channel when at least one canonical sample contains all
  four W/X/Y/Z quaternion components. Partial components spread across samples
  do not count as available, and existing channel order and detection remain
  unchanged.

### Changed

* Compact Ingestion summaries now show sender, provider and the inbound email
  receipt timestamp separately from the explicitly labelled Activity sailing
  interval and sample count.
* Expanded Ingestion detail keeps `Email received` with the original message
  provenance under Source, keeps processing-attempt timing under Processing,
  and retains outbound notification timing as a separate opposite-direction
  communication state.
* Existing deployment selection, canonical track schema, normalization,
  persistence, ingestion, retry/reprocess, outbound notification, Activity,
  Session, consent, capability, maneuver, Viewer and backend/API semantics
  remain unchanged outside the completed Admin increments.

### Issues

- [#84](https://github.com/maxsail-project/tackbar/issues/84) — [#84] Admin Activity technical track omits Quaternion availability
- [#85](https://github.com/maxsail-project/tackbar/issues/85) — [#85] Improve Ingestion email timing and inbound/outbound traceability
- [#86](https://github.com/maxsail-project/tackbar/issues/86) — [#86] Show deployed release version in Admin header

### Validation

Before release preparation, Issues #84, #85 and #86 recorded implementation
acceptance and manual validation PASS. Their recorded automated validation
covered 11 focused backend Admin Activity tests, 74 focused Admin frontend
tests, 2 deployment-script tests, frontend typecheck, frontend production
build and `git diff --check` as applicable. No dependencies were added or
removed.

Release preparation performed release-range and completed-Issue
reconciliation, documentation consistency, bilingual release-entry and
publication-body equivalence review, final diff and whitespace checks, and
repository/remote publication-state verification. The implementation checks
were not rerun during this documentation-only preparation.

Production deployment remains pending. The deployed Admin release label and
the clarified operational evidence have not yet been validated in the
production runtime. No tag, GitHub Release or production deployment is part of
release preparation.

---

## v0.7.11 Californian — Claridad operativa de Admin (Lista para release — validación de producción pendiente)

### Español

Mejora la claridad cotidiana de Admin identificando la release desplegada,
corrigiendo la evidencia de telemetría quaternion y separando el momento de
recepción del email de los tiempos de navegación y procesamiento.

### Añadido

* Los builds de releases de producción inyectan ahora en el frontend el tag
  exacto de la release desplegada, y Admin lo muestra en el encabezado
  existente. El desarrollo local y los builds de tests conservan el encabezado
  anterior sin un separador vacío cuando no hay tag de release disponible.

### Corregido

* La evidencia del track técnico de Activity muestra ahora `QUATERNION` como un
  único canal lógico de telemetría disponible cuando al menos una muestra
  canónica contiene los cuatro componentes quaternion W/X/Y/Z. Los componentes
  parciales repartidos entre muestras no cuentan como disponibles, y el orden y
  la detección de los canales existentes permanecen sin cambios.

### Cambiado

* Los resúmenes compactos de Ingestion muestran ahora remitente, proveedor y
  timestamp de recepción del email entrante separados del intervalo de
  navegación de la Activity, etiquetado explícitamente, y del número de muestras.
* El detalle expandido de Ingestion mantiene `Email received` con la procedencia
  del mensaje original en Source, conserva los tiempos de intentos en Processing
  y mantiene los tiempos de notificación saliente como un estado de comunicación
  separado y en dirección opuesta.
* Las semánticas existentes de selección del despliegue, esquema de track
  canónico, normalización, persistencia, ingestión, reintentos/reprocesamiento,
  notificación saliente, Activity, Session, consentimiento, capabilities,
  maniobras, Viewer y backend/API permanecen sin cambios fuera de los
  incrementos Admin completados.

### Issues

- [#84](https://github.com/maxsail-project/tackbar/issues/84) — [#84] Admin Activity technical track omits Quaternion availability
- [#85](https://github.com/maxsail-project/tackbar/issues/85) — [#85] Improve Ingestion email timing and inbound/outbound traceability
- [#86](https://github.com/maxsail-project/tackbar/issues/86) — [#86] Show deployed release version in Admin header

### Validación

Antes de preparar la release, los Issues #84, #85 y #86 registraron aceptación
de implementación y validación manual PASS. Su validación automatizada
registrada cubrió 11 tests backend focalizados de Admin Activity, 74 tests
frontend focalizados de Admin, 2 tests del script de despliegue, typecheck
frontend, build de producción frontend y `git diff --check` según correspondía.
No se añadieron ni eliminaron dependencias.

La preparación de la release comprobó el rango de release y la reconciliación
de Issues completados, la consistencia documental, la entrada bilingüe y la
equivalencia del cuerpo de publicación, el diff final y los espacios en blanco,
y el estado del repositorio, del remoto y de publicación. Los checks de
implementación no se volvieron a ejecutar durante esta preparación solo
documental.

El despliegue en producción sigue pendiente. La etiqueta de release desplegada
en Admin y la evidencia operativa aclarada aún no se han validado en el runtime
de producción. La preparación no incluye ningún tag, GitHub Release ni
despliegue a producción.

---

## v0.7.10 Californian — Admin Operations & Traceability (Release-ready — production validation pending)

### English

Makes TackBar Admin a coherent operational surface for following an inbound
track through Ingestion, Activity, Sailor and Session while preserving the
existing pilot, domain and Viewer semantics.

### Added

* Activities are now a first-class Admin section with compact searchable
  summaries, full-width operational detail, canonical track/source context,
  Sailor, Session and source-Ingestion traceability, read-only diagnostics and
  explicit maneuver-artifact status and recalculation.
* Admin Activity traceability resolves an authoritative source Ingestion when
  available, keeps a single reused or legacy relation navigable, represents
  multiple non-authoritative candidates as ambiguous without guessing, and
  exposes those candidates only as advanced diagnostic evidence.
* All four top-level Admin entity lists provide consistent client-side search
  over their already-loaded human-readable operational context, with exact IDs
  retained as a secondary traceability aid.

### Changed

* Ingestions, Activities, Sailors and Sessions now use one compact
  single-column list and full-width expanded-detail model. Cross-entity
  relations navigate to each entity's owning section with human-readable
  identity and consistent unavailable or ambiguous states.
* Admin presentation now uses a shared interaction grammar that keeps data,
  relations, actions, status and disclosure visually distinct across mobile,
  tablet and desktop, with consistent fact grids, relation rows, section
  hierarchy, maintenance groups and read-only diagnostics.
* Ingestion detail more clearly separates what arrived, processing history,
  outcome, produced Activity and related Sailor/Session context while
  preserving processing, deduplication, disposition and reprocessing behavior.
* Sailor detail now separates current state, consent, Personal TackBar access,
  Activity/Session traceability, communication state and eligible maintenance
  actions without changing consent or authorization semantics.
* Session detail now distinguishes technical membership and current
  shareability, original Session access, temporary QR access, lifetime and
  maintenance. The normal Admin renewal value is 90 days while generic
  lifetime-service behavior remains unchanged.
* Existing Activity identity, Session matching and membership, ingestion
  provenance, consent, ACTIVE-only visibility, capability and temporary-share
  lifecycle, maneuver analytics, Viewer and persistence semantics remain
  unchanged outside the completed Admin increments.

### Issues

- [#77](https://github.com/maxsail-project/tackbar/issues/77) — [#77] Review Admin Ingestion cards for operational readability and traceability
- [#78](https://github.com/maxsail-project/tackbar/issues/78) — [#78] Review Admin Sailor cards for operational readability and traceability
- [#79](https://github.com/maxsail-project/tackbar/issues/79) — [#79] Review Admin Session cards for operational readability and traceability
- [#80](https://github.com/maxsail-project/tackbar/issues/80) — [#80] Introduce Activities as a first-class Admin operational section
- [#81](https://github.com/maxsail-project/tackbar/issues/81) — [#81] Review and consolidate Admin cross-section UX/UI consistency

### Validation

Before release preparation, Issues #77, #79 and #80 recorded implementation
review and manual validation PASS together with focused backend/frontend tests,
frontend typecheck, frontend production build and `git diff --check` as
applicable. Issue #78 was closed as completed for the Sailor increment, and
Issue #81 recorded final manual Admin validation PASS across Ingestions,
Activities, Sailors and Sessions after the consolidated interaction grammar
and its documentation correction were accepted. No dependencies were added or
removed.

Release preparation performed release-range and completed-Issue
reconciliation, documentation consistency, bilingual release-entry and
publication-body equivalence review, final diff and whitespace checks, and
repository/remote publication-state verification. The implementation checks
were not rerun during this documentation-only preparation.

Production deployment and end-to-end validation of the consolidated Admin
workflows with real production pilot data remain pending. No tag, GitHub
Release or production deployment is part of release preparation.

---

## v0.7.10 Californian — Operaciones y trazabilidad de Admin (Lista para release — validación de producción pendiente)

### Español

Convierte TackBar Admin en una superficie operativa coherente para seguir un
track entrante a través de Ingestion, Activity, Sailor y Session, conservando
las semánticas existentes del piloto, del dominio y del Viewer.

### Añadido

* Activities es ahora una sección Admin de primer nivel con resúmenes compactos
  y buscables, detalle operativo a ancho completo, contexto de track canónico y
  origen, trazabilidad hacia Sailor, Session e Ingestion de origen, diagnósticos
  de solo lectura y estado y recálculo explícitos del artefacto de maniobras.
* La trazabilidad Admin de Activity resuelve una Ingestion de origen autoritativa
  cuando está disponible, mantiene navegable una única relación reutilizada o
  legacy, representa múltiples candidatos no autoritativos como ambiguos sin
  adivinar y expone esos candidatos solo como evidencia diagnóstica avanzada.
* Las cuatro listas de entidades Admin de primer nivel ofrecen una búsqueda
  client-side consistente sobre el contexto operativo legible ya cargado, con
  los IDs exactos conservados como ayuda secundaria de trazabilidad.

### Cambiado

* Ingestions, Activities, Sailors y Sessions usan ahora un único modelo de lista
  compacta de una columna y detalle expandido a ancho completo. Las relaciones
  entre entidades navegan a la sección propietaria de cada entidad con identidad
  legible y estados no disponibles o ambiguos consistentes.
* La presentación Admin usa ahora una gramática de interacción compartida que
  mantiene visualmente distintos datos, relaciones, acciones, estados y
  disclosures en móvil, tablet y escritorio, con grids de hechos, filas de
  relación, jerarquía de secciones, grupos de mantenimiento y diagnósticos de
  solo lectura consistentes.
* El detalle de Ingestion separa con más claridad lo recibido, el historial de
  procesamiento, el resultado, la Activity producida y el contexto relacionado
  de Sailor/Session, conservando el procesamiento, la deduplicación, la
  disposición administrativa y el reprocesamiento.
* El detalle de Sailor separa ahora estado actual, consentimiento, acceso a
  Personal TackBar, trazabilidad de Activities/Sessions, comunicación y acciones
  de mantenimiento elegibles sin cambiar las semánticas de consentimiento o
  autorización.
* El detalle de Session distingue ahora membresía técnica y compartibilidad
  actual, acceso original a Session, acceso QR temporal, ciclo de vida y
  mantenimiento. El valor normal de renovación en Admin es de 90 días, mientras
  el comportamiento genérico del servicio de ciclo de vida permanece sin cambios.
* Las semánticas existentes de identidad de Activity, matching y membresía de
  Session, procedencia de Ingestion, consentimiento, visibilidad solo ACTIVE,
  ciclo de vida de capabilities y shares temporales, analítica de maniobras,
  Viewer y persistencia permanecen sin cambios fuera de los incrementos Admin
  completados.

### Issues

- [#77](https://github.com/maxsail-project/tackbar/issues/77) — [#77] Review Admin Ingestion cards for operational readability and traceability
- [#78](https://github.com/maxsail-project/tackbar/issues/78) — [#78] Review Admin Sailor cards for operational readability and traceability
- [#79](https://github.com/maxsail-project/tackbar/issues/79) — [#79] Review Admin Session cards for operational readability and traceability
- [#80](https://github.com/maxsail-project/tackbar/issues/80) — [#80] Introduce Activities as a first-class Admin operational section
- [#81](https://github.com/maxsail-project/tackbar/issues/81) — [#81] Review and consolidate Admin cross-section UX/UI consistency

### Validación

Antes de preparar la release, los Issues #77, #79 y #80 registraron revisión de
implementación y validación manual PASS junto con tests backend/frontend
focalizados, typecheck frontend, build de producción frontend y
`git diff --check` según correspondía. El Issue #78 se cerró como completado
para el incremento de Sailor, y el Issue #81 registró la validación manual Admin
final PASS en Ingestions, Activities, Sailors y Sessions tras aceptar la
gramática de interacción consolidada y su corrección documental. No se
añadieron ni eliminaron dependencias.

La preparación de la release comprobó el rango de release y la reconciliación
de Issues completados, la consistencia documental, la entrada bilingüe y la
equivalencia del cuerpo de publicación, el diff final y los espacios en blanco,
y el estado del repositorio, del remoto y de publicación. Los checks de
implementación no se volvieron a ejecutar durante esta preparación solo
documental.

El despliegue en producción y la validación end-to-end de los flujos Admin
consolidados con datos reales del piloto en producción siguen pendientes. La
preparación no incluye ningún tag, GitHub Release ni despliegue a producción.

---

## v0.7.9 Californian — Versus (VS) Analytics (Release-ready — production validation pending)

### English

Adds an Analysis Window distribution view that makes Primary and Comparison
speed and course patterns directly comparable while preserving the existing
time-series and collaborative Viewer semantics.

### Added

* `VS` is now the first and default Viewer mode, alongside the existing
  `SOG | COG | HEEL | TRIM` time-series views. It remains a presentation mode,
  not a new sailing metric.
* The VS view presents a time-weighted SOG speed histogram and a time-weighted
  circular COG course rose for the shared GPS/UTC Analysis Window. It works
  with Primary alone or with Primary and Comparison using common bins, sectors
  and per-chart percentage scales.
* Metric-specific time coverage is shown for each selected Activity. An
  Activity below the centralized 80% threshold is omitted from that
  distribution with an explicit unavailable message, while an eligible peer
  remains visible.

### Changed

* VS calculations use canonical source timestamps and the complete relevant
  normalized sample population. Represented intervals are clipped to the
  Analysis Window, gaps over the centralized 1.5-second limit are excluded,
  SOG uses aligned 0.5-knot bins, and COG uses north-centered circular 10°
  sectors with correct 0°/360° wrapping.
* Comparison renders before Primary and both use equivalent default visual
  weight, keeping Primary visible where geometries overlap without weakening
  Comparison by default. Visual and analytical tuning values are centralized.
* Existing SOG, COG, HEEL and TRIM time-series plus Summary, map, replay,
  maneuver, Session, persistence, consent and API semantics remain unchanged.

### Issues

- [#72](https://github.com/maxsail-project/tackbar/issues/72) — [#72] Add VS distribution view for Analysis Window comparison

### Validation

Before release preparation, Issue #72 recorded acceptance PASS at `0cedf33`
with 27 focused VS/selector/distribution tests, frontend typecheck, frontend
production build and `git diff --check` passing, plus manual responsive/visual
validation with real Viewer data. The build retained only the existing
non-failing Vite large-chunk advisory. No dependencies were added or removed.

Release preparation performed release-range and completed-Issue
reconciliation, documentation consistency, bilingual release-entry and
publication-body equivalence review, final diff and whitespace checks, and
repository/remote publication-state verification. The implementation checks
were not rerun during this documentation-only preparation.

Production deployment and end-to-end validation of VS with real production
Viewer data remain pending. No tag, GitHub Release or production deployment is
part of release preparation.

---

## v0.7.9 Californian — Analítica Versus (VS) (Lista para release — validación de producción pendiente)

### Español

Añade una vista de distribuciones para la Analysis Window que permite comparar
directamente los patrones de velocidad y rumbo de Primary y Comparison,
conservando las series temporales y las semánticas colaborativas existentes del
Viewer.

### Añadido

* `VS` es ahora la primera vista y la predeterminada del Viewer, junto a las
  series temporales existentes `SOG | COG | HEEL | TRIM`. Sigue siendo un modo
  de presentación, no una nueva métrica de navegación.
* La vista VS presenta un histograma de velocidad SOG ponderado por tiempo y
  una rosa circular de rumbo COG ponderada por tiempo para la Analysis Window
  GPS/UTC compartida. Funciona solo con Primary o con Primary y Comparison,
  usando bins, sectores y escalas porcentuales comunes dentro de cada gráfico.
* Se muestra la cobertura temporal específica de cada métrica para cada
  Activity seleccionada. Una Activity por debajo del umbral centralizado del
  80% se omite de esa distribución con un mensaje explícito de no
  disponibilidad, mientras una compañera elegible permanece visible.

### Cambiado

* Los cálculos de VS usan timestamps canónicos de origen y la población
  completa de muestras normalizadas relevantes. Los intervalos representados
  se recortan a la Analysis Window, se excluyen los huecos superiores al límite
  centralizado de 1,5 segundos, SOG usa bins alineados de 0,5 nudos y COG usa
  sectores circulares de 10° centrados al norte con tratamiento correcto del
  cruce 0°/360°.
* Comparison se renderiza antes que Primary y ambas tienen el mismo peso visual
  predeterminado, manteniendo visible Primary donde se solapan las geometrías
  sin debilitar Comparison por defecto. Los valores de ajuste visual y
  analítico están centralizados.
* Las series temporales existentes de SOG, COG, HEEL y TRIM, así como las
  semánticas de Summary, mapa, replay, maniobras, Session, persistencia,
  consentimiento y API, permanecen sin cambios.

### Issues

- [#72](https://github.com/maxsail-project/tackbar/issues/72) — [#72] Add VS distribution view for Analysis Window comparison

### Validación

Antes de preparar la release, el Issue #72 registró aceptación PASS en
`0cedf33` con 27 tests focalizados de VS/selector/distribuciones, typecheck
frontend, build de producción frontend y `git diff --check` correctos, además
de validación manual responsive/visual con datos reales del Viewer. El build
mantuvo únicamente el aviso no bloqueante existente de Vite sobre el tamaño de
chunks. No se añadieron ni eliminaron dependencias.

La preparación de la release comprobó el rango de release y la reconciliación
de Issues completados, la consistencia documental, la entrada bilingüe y la
equivalencia del cuerpo de publicación, el diff final y los espacios en blanco,
y el estado del repositorio, del remoto y de publicación. Los checks de
implementación no se volvieron a ejecutar durante esta preparación solo
documental.

El despliegue en producción y la validación end-to-end de VS con datos reales
del Viewer de producción siguen pendientes. La preparación no incluye ningún
tag, GitHub Release ni despliegue a producción.

---

## v0.7.8 Californian — Large Track Stability (Release-ready — production validation pending)

### English

Keeps the Session Viewer stable when a complete Activity contains a very large
timestamp population and hardens the existing release-based production
deployment path.

### Fixed

* Temporal chart ranges are now calculated iteratively from finite timestamps,
  avoiding JavaScript call-argument limits that could crash the Viewer on a
  valid large track.
* Exact minimum/maximum results, non-finite filtering and input immutability are
  preserved without downsampling or changing the complete normalized sample
  population, Analysis Window, chart or zoom semantics.

### Changed

* The production deployment script now prepares changed backend and frontend
  dependencies for the target release and restores the previous checkout when
  frontend preparation or build fails before publication.
* Production workflow run names now identify the requested release tag and
  whether the run came from release publication or manual dispatch.

### Issues

- [#69](https://github.com/maxsail-project/tackbar/issues/69) — [#69] Prevent Session Viewer crash on large tracks

### Validation

Before release preparation, Issue #69 recorded acceptance PASS at `4c6ff88`
with 15/15 targeted frontend tests, frontend typecheck, frontend production
build and `git diff --check` passing. Its regression coverage includes 150,000
unsorted timestamps, exact bounds, non-finite filtering, all-invalid input and
input immutability. No dependencies were added or removed.

Release preparation ran the complete frontend regression suite (328/328),
frontend typecheck, frontend production build and the focused deployment-script
tests (2/2); all passed. The production build retained its non-failing chunk-size
warning, and pytest reported a non-failing cache-write warning. Preparation also
performed release-range and completed-Issue reconciliation, documentation
consistency, bilingual release-entry and publication-body equivalence review,
final diff and whitespace checks, and repository/remote publication-state
verification.

Production deployment, validation against the real 128,415-sample Activity and
end-to-end validation of the dependency-aware deployment path remain pending.
No tag, GitHub Release or production deployment is part of release preparation.

---

## v0.7.8 Californian — Estabilidad con tracks grandes (Lista para release — validación de producción pendiente)

### Español

Mantiene estable el Session Viewer cuando una Activity completa contiene una
población de timestamps muy grande y refuerza la ruta existente de despliegue a
producción basada en releases.

### Corregido

* Los rangos temporales de los gráficos se calculan ahora de forma iterativa a
  partir de timestamps finitos, evitando los límites de argumentos de llamada
  de JavaScript que podían bloquear el Viewer con un track grande válido.
* Se conservan los resultados mínimo/máximo exactos, el filtrado de valores no
  finitos y la inmutabilidad de la entrada, sin downsampling ni cambios en la
  población completa de muestras normalizadas, la Analysis Window o las
  semánticas de gráficos y zoom.

### Cambiado

* El script de despliegue a producción prepara ahora las dependencias backend y
  frontend que cambien para la release objetivo y restaura el checkout anterior
  si falla la preparación o el build frontend antes de la publicación.
* Los nombres de las ejecuciones del workflow de producción identifican ahora
  el tag de release solicitado y si la ejecución procede de la publicación de
  una release o de un lanzamiento manual.

### Issues

- [#69](https://github.com/maxsail-project/tackbar/issues/69) — [#69] Prevent Session Viewer crash on large tracks

### Validación

Antes de preparar la release, el Issue #69 registró aceptación PASS en
`4c6ff88` con 15/15 tests frontend focalizados, typecheck frontend, build de
producción frontend y `git diff --check` correctos. Su cobertura de regresión
incluye 150.000 timestamps desordenados, límites exactos, filtrado de valores no
finitos, entrada completamente inválida e inmutabilidad de la entrada. No se
añadieron ni eliminaron dependencias.

La preparación de la release ejecutó la suite completa de regresión frontend
(328/328), el typecheck frontend, el build de producción frontend y los tests
focalizados del script de despliegue (2/2); todos fueron correctos. El build de
producción mantuvo su aviso no bloqueante sobre el tamaño de chunks y pytest
informó de un aviso no bloqueante al escribir la caché. La preparación también
comprobó el rango de release y la reconciliación de Issues completados, la
consistencia documental, la entrada bilingüe y la equivalencia del cuerpo de
publicación, el diff final y los espacios en blanco, y el estado del repositorio,
del remoto y de publicación.

El despliegue en producción, la validación con la Activity real de 128.415
muestras y la validación end-to-end de la ruta de despliegue con gestión de
dependencias siguen pendientes. La preparación no incluye ningún tag, GitHub
Release ni despliegue a producción.

---

## v0.7.7 Californian — Session Sharing & Pilot Cleanup (Release-ready — production validation pending)

### English

Adds bounded in-person Session sharing, makes original Session access expiry
visible, and removes the obsolete Gmail acquisition path from the pilot
runtime.

### Added

* A valid original Session capability can now create or reuse one temporary QR
  share for the same Session. The QR contains only a separate temporary TackBar
  capability and never exposes or redirects to the original Session capability.
* Temporary QR access expires at the earlier of 48 hours after creation or the
  Session expiry captured at creation, persists across backend restart, remains
  bound to the current originating capability and cannot create another share.
* The Session Viewer distinguishes temporary `Shared Session` access, shows its
  authoritative remaining lifetime and hides the Share action from temporary
  access. Existing ACTIVE-only visibility continues to apply.
* Original Session access now shows `Available until` with the authoritative
  backend expiry formatted in the browser's local timezone. Temporary access
  continues to use its separate temporary expiry.

### Changed

* Runtime mailbox acquisition is now OVH-only. `TACKBAR_MAILBOX_PROVIDER`
  remains the stable selection seam with `ovh` as its default and only accepted
  value.
* Historical ingestion records with `provider="gmail"` remain readable and
  reprocessable from preserved originals without Gmail access. Provider-message
  identity, OVH cursor and failure-isolation behavior, Activity and Session
  processing, consent, analytics and Viewer semantics remain unchanged.

### Removed

* The Gmail acquisition adapter, OAuth/token maintenance path, diagnostic
  script and Google client dependencies are no longer part of the runtime.
  Production credential/token cleanup remains an explicit operator action.

### Issues

- [#9](https://github.com/maxsail-project/tackbar/issues/9) — [#9] Remove Gmail mailbox support from the TackBar runtime
- [#25](https://github.com/maxsail-project/tackbar/issues/25) — [#25] QR Session sharing
- [#67](https://github.com/maxsail-project/tackbar/issues/67) — Show original Session access expiry in Viewer

### Validation

Before release preparation, Issue #9 recorded acceptance PASS with 76 focused
OVH/mailbox/ingestion tests, 146 broader related backend regression tests, 222
selected tests in total, successful import of all 73 `app` modules, backend
compile/import and PowerShell preflight checks, and a clean `git diff --check`.
It did not claim live-mailbox validation. Issue #25 recorded acceptance after
code review and manual validation; its accepted implementation includes focused
backend and frontend regression coverage for temporary-share creation, reuse,
lifetime, persistence, invalidation, visibility and presentation. Issue #67
recorded acceptance review and manual validation PASS, plus passing focused
backend/frontend tests, frontend typecheck and production build, Python compile
validation and `git diff --check`.

Release preparation performed release-range and completed-Issue reconciliation,
documentation consistency, bilingual release-entry and publication-body
equivalence review, final diff and whitespace checks, and repository/remote
publication-state verification. The implementation checks were not rerun during
this documentation-only preparation.

Production deployment and end-to-end production validation of the OVH-only
mailbox path, temporary QR Session sharing and original Session expiry
presentation remain pending. No tag, GitHub Release, production secret cleanup
or production deployment is part of release preparation.

---

## v0.7.7 Californian — Compartir Sessions y limpieza del piloto (Lista para release — validación de producción pendiente)

### Español

Añade el acceso compartido presencial y limitado a una Session, hace visible
la caducidad del acceso original a la Session y elimina del runtime del piloto
la ruta obsoleta de adquisición mediante Gmail.

### Añadido

* Una capability original válida de Session puede crear o reutilizar un único
  QR temporal para compartir la misma Session. El QR contiene solo una
  capability temporal e independiente de TackBar y nunca expone ni redirige a
  la capability original de la Session.
* El acceso QR temporal caduca en el momento más temprano entre 48 horas desde
  su creación y la caducidad de la Session capturada al crearlo, persiste tras
  reiniciar el backend, permanece vinculado a la capability de origen vigente
  y no puede crear otro acceso compartido.
* El Session Viewer distingue el acceso temporal `Shared Session`, muestra su
  tiempo restante autoritativo y oculta la acción Share en el acceso temporal.
  La visibilidad existente limitada a Sailors ACTIVE sigue aplicándose.
* El acceso original a la Session muestra ahora `Available until` con la
  caducidad autoritativa del backend formateada en la zona horaria local del
  navegador. El acceso temporal continúa usando su caducidad independiente.

### Cambiado

* La adquisición runtime del buzón es ahora exclusivamente mediante OVH.
  `TACKBAR_MAILBOX_PROVIDER` permanece como punto estable de selección, con
  `ovh` como valor predeterminado y único aceptado.
* Los registros históricos de ingestión con `provider="gmail"` siguen siendo
  legibles y reprocesables desde los originales conservados sin acceso a
  Gmail. La identidad de mensajes del proveedor, el cursor y el aislamiento de
  fallos de OVH, el procesamiento de Activities y Sessions, el consentimiento,
  la analítica y las semánticas del Viewer permanecen sin cambios.

### Eliminado

* El adaptador de adquisición de Gmail, la ruta de mantenimiento OAuth/tokens,
  el script de diagnóstico y las dependencias cliente de Google ya no forman
  parte del runtime. La limpieza de credenciales/tokens de producción sigue
  siendo una acción explícita del operador.

### Issues

- [#9](https://github.com/maxsail-project/tackbar/issues/9) — [#9] Remove Gmail mailbox support from the TackBar runtime
- [#25](https://github.com/maxsail-project/tackbar/issues/25) — [#25] QR Session sharing
- [#67](https://github.com/maxsail-project/tackbar/issues/67) — Show original Session access expiry in Viewer

### Validación

Antes de preparar la release, el Issue #9 registró aceptación PASS con 76 tests
focalizados de OVH/buzón/ingestión, 146 tests de regresión backend relacionados
más amplios, 222 tests seleccionados en total, importación correcta de los 73
módulos de `app`, checks de compilación/importación backend y preflight de
PowerShell correctos, y un `git diff --check` limpio. No declaró validación con
el buzón real. El Issue #25 registró aceptación tras revisión de código y
validación manual; su implementación aceptada incluye cobertura de regresión
backend y frontend focalizada en creación, reutilización, vigencia, persistencia,
invalidación, visibilidad y presentación del acceso temporal. El Issue #67
registró revisión de aceptación y validación manual PASS, además de tests
backend/frontend focalizados, typecheck frontend y build de producción,
validación de compilación Python y `git diff --check` correctos.

La preparación de la release comprobó el rango de release y la reconciliación
de Issues completados, la consistencia documental, la entrada bilingüe y la
equivalencia del cuerpo de publicación, el diff final y los espacios en blanco,
y el estado del repositorio, del remoto y de publicación. Los checks de
implementación no se volvieron a ejecutar durante esta preparación solo
documental.

El despliegue en producción y la validación end-to-end en producción de la ruta
de buzón exclusivamente OVH, el acceso QR temporal a Sessions y la presentación
de la caducidad de la Session original siguen pendientes. La preparación no
incluye ningún tag, GitHub Release, limpieza de secretos de producción ni
despliegue a producción.

---

## v0.7.6 Californian — Analytics & Map Orientation (Release-ready — production validation pending)

### English

Generates maneuver analytics during Activity processing and improves manual
map orientation during collaborative debriefing.

### Added

* Newly ingested Activities now generate their existing maneuver analytics
  artifact after the canonical track and Session processing have completed.
* Explicit Activity reprocessing now regenerates maneuver analytics against
  the rewritten canonical track.
* The Session Viewer map now shows its current geographic bearing in a compact,
  top-center `DIR 000°–359°` indicator that updates during rotation.

### Changed

* Eager maneuver generation reuses the existing algorithm, artifact schema,
  canonical-track SHA-256 invalidation and lazy self-healing path. Unexpected
  derived-analytics failures do not invalidate otherwise successful Activity
  or Session processing.
* Analysis Window-driven track refits now preserve the current MapLibre map
  bearing while continuing to update center and zoom for the visible bounds.
* Native map rotation gestures and controls, boat-marker COG compensation,
  maneuver API and metrics, replay, Analysis Window, Activity and Session
  semantics remain unchanged. The `DIR` value is map-camera orientation only;
  it does not introduce or infer wind, COG or HDG data.

### Issues

- [#63](https://github.com/maxsail-project/tackbar/issues/63) — Generate maneuver analytics when Activity processing completes
- [#64](https://github.com/maxsail-project/tackbar/issues/64) — Preserve map bearing when Analysis Window refits the track
- [#65](https://github.com/maxsail-project/tackbar/issues/65) — Show current map bearing in degrees

### Validation

Before release preparation, Issue #63 recorded human acceptance, technical
review PASS, passing focused backend regression and compile checks, and
confirmed best-effort analytics failure semantics with lazy recovery. Issue
#64 recorded technical review PASS, manual validation PASS with one and two
Activities, and passing focused frontend tests, typecheck, production build
and diff check. Issue #65 recorded technical review and manual validation PASS,
plus passing focused frontend tests, typecheck, production build and diff
check.

Release preparation performed documentation consistency, completed-Issue
traceability, bilingual release-entry and publication-body equivalence review,
final diff and whitespace checks, and repository/remote publication-state
verification. The implementation checks were not rerun during preparation.

Production deployment and end-to-end production validation of eager analytics
generation and map-orientation behavior remain pending. No tag, GitHub Release
or production deployment is part of release preparation.

---

## v0.7.6 Californian — Analítica y orientación del mapa (Lista para release — validación de producción pendiente)

### Español

Genera la analítica de maniobras durante el procesamiento de Activities y
mejora la orientación manual del mapa durante el debriefing colaborativo.

### Añadido

* Las Activities recién ingeridas generan ahora su artefacto existente de
  analítica de maniobras después de completar el track canónico y el
  procesamiento de la Session.
* El reprocesamiento explícito de una Activity regenera ahora la analítica de
  maniobras contra el track canónico reescrito.
* El mapa del Session Viewer muestra ahora su bearing geográfico actual en un
  indicador compacto y centrado arriba, `DIR 000°–359°`, que se actualiza
  durante la rotación.

### Cambiado

* La generación anticipada de maniobras reutiliza el algoritmo, el esquema del
  artefacto, la invalidación por SHA-256 del track canónico y la recuperación
  lazy existentes. Los fallos inesperados de la analítica derivada no invalidan
  el procesamiento correcto de una Activity o Session.
* Los reajustes del track provocados por cambios en la Analysis Window
  conservan ahora el bearing actual del mapa MapLibre mientras continúan
  actualizando el centro y el zoom para los límites visibles.
* Los gestos y controles nativos de rotación, la compensación COG de los
  marcadores de barco, la API y métricas de maniobras, el replay, la Analysis
  Window y las semánticas de Activity y Session permanecen sin cambios. El
  valor `DIR` representa solo la orientación de la cámara del mapa; no
  introduce ni infiere datos de viento, COG o HDG.

### Issues

- [#63](https://github.com/maxsail-project/tackbar/issues/63) — Generate maneuver analytics when Activity processing completes
- [#64](https://github.com/maxsail-project/tackbar/issues/64) — Preserve map bearing when Analysis Window refits the track
- [#65](https://github.com/maxsail-project/tackbar/issues/65) — Show current map bearing in degrees

### Validación

Antes de preparar la release, el Issue #63 registró aceptación humana, revisión
técnica PASS, checks focalizados de regresión backend y compilación correctos,
y confirmó la semántica best-effort de los fallos de analítica con recuperación
lazy. El Issue #64 registró revisión técnica PASS, validación manual PASS con
una y dos Activities, y tests frontend focalizados, typecheck, build de
producción y diff check correctos. El Issue #65 registró revisión técnica y
validación manual PASS, además de tests frontend focalizados, typecheck, build
de producción y diff check correctos.

La preparación de la release comprobó la consistencia documental, la
trazabilidad de Issues completados, la entrada bilingüe y la equivalencia del
cuerpo de publicación, el diff final y los espacios en blanco, y el estado del
repositorio, del remoto y de publicación. Los checks de implementación no se
volvieron a ejecutar durante la preparación.

El despliegue en producción y la validación end-to-end en producción de la
generación anticipada de analítica y del comportamiento de orientación del mapa
siguen pendientes. La preparación no incluye ningún tag, GitHub Release ni
despliegue a producción.

---

## v0.7.5 Californian — Boat Marker Orientation Hotfix (Release-ready — production validation pending)

### English

Keeps Session Viewer boat markers aligned with their geographic COG when the
map is rotated.

### Fixed

* Primary and comparison boat-marker rotation now compensates for the current
  MapLibre map bearing, so each bow continues to point along its geographic COG
  instead of remaining referenced to screen north.
* Bearing compensation uses circular normalization across 0°/360° while
  preserving north-up orientation when the map bearing is 0°.
* Instantaneous COG telemetry remains the actual COG. Replay time and marker
  position, track geometry, map fitting/focus, and existing Activity and
  Session semantics remain unchanged.

### Issues

- [#61](https://github.com/maxsail-project/tackbar/issues/61) — Keep boat markers aligned with COG when the map is rotated

### Validation

Before release preparation, Issue #61 recorded human acceptance after local
manual validation with one and two boats and map rotation. Its accepted
implementation evidence recorded `TrackMap.test.ts` with 30 passing tests,
passing frontend typecheck, passing production build, and a clean
`git diff --check`.

Release preparation performed documentation consistency, completed-Issue
traceability, bilingual release-entry and publication-body equivalence review,
final diff and whitespace checks, and repository/remote publication-state
verification. The implementation checks were not rerun during preparation.

Production deployment and end-to-end production validation of rotated-map
marker orientation remain pending. No tag, GitHub Release or production
deployment is part of release preparation.

---

## v0.7.5 Californian — Hotfix de orientación de marcadores de barco (Lista para release — validación de producción pendiente)

### Español

Mantiene los marcadores de barco del Session Viewer alineados con su COG
geográfico cuando se rota el mapa.

### Corregido

* La rotación de los marcadores de barco Primary y Comparison compensa ahora
  el bearing actual del mapa MapLibre, para que cada proa siga apuntando según
  su COG geográfico en vez de permanecer referenciada al norte de la pantalla.
* La compensación del bearing usa normalización circular en el límite
  0°/360° y conserva la orientación north-up cuando el bearing del mapa es 0°.
* La telemetría COG instantánea sigue mostrando el COG real. El tiempo de
  replay y la posición de los marcadores, la geometría de los tracks, el
  ajuste/foco del mapa y las semánticas existentes de Activity y Session
  permanecen sin cambios.

### Issues

- [#61](https://github.com/maxsail-project/tackbar/issues/61) — Keep boat markers aligned with COG when the map is rotated

### Validación

Antes de preparar la release, el Issue #61 registró aceptación humana después
de la validación manual local con uno y dos barcos y rotación del mapa. Su
evidencia de implementación aceptada registró `TrackMap.test.ts` con 30 tests
correctos, typecheck frontend correcto, build de producción correcto y
`git diff --check` limpio.

La preparación de la release comprobó la consistencia documental, la
trazabilidad de Issues completados, la entrada bilingüe y la equivalencia del
cuerpo de publicación, el diff final y los espacios en blanco, y el estado del
repositorio, del remoto y de publicación. Los checks de implementación no se
volvieron a ejecutar durante la preparación.

El despliegue en producción y la validación end-to-end en producción de la
orientación de los marcadores con el mapa rotado siguen pendientes. La
preparación no incluye ningún tag, GitHub Release ni despliegue a producción.

---

## v0.7.4 Californian — VKX Ingestion and Canonical Quaternion Preservation (Release-ready — production validation pending)

### English

Adds Vakaros VKX as a supported track format while preserving richer
orientation telemetry in TackBar's provider-independent canonical track.

### Added

* Vakaros `.vkx` and gzip-wrapped `.vkx.gz` attachments are accepted through
  the existing OVH and maintained Gmail acquisition paths, then continue
  through the common ingestion, Activity and Session flow.
* The VKX v1.4 parser normalizes timestamp, position, SOG and circular COG and
  preserves the raw orientation quaternion as optional canonical `quat_w`,
  `quat_x`, `quat_y` and `quat_z` fields.
* Vakaros CSV exports may provide the same optional quaternion fields through
  `q_w`, `q_x`, `q_y` and `q_z`; the existing CSV/CSV.GZ form without them
  remains supported.
* When VKX device configuration unambiguously asserts that the device is fixed
  to the body frame, canonical HDG, HEEL and TRIM are derived from the
  normalized true-NED quaternion without using COG as a heading substitute.

### Changed

* Newly persisted canonical tracks use the expanded fourteen-column schema.
  Historical ten-column tracks remain readable without migration and expose
  unavailable quaternion values in memory.
* Vakaros parser dispatch and Activity reprocessing now recognize CSV,
  CSV.GZ, VKX and VKX.GZ while retaining Activity source `vakaros` and current
  raw-file SHA-256 duplicate behavior.
* The public Activity Track API and Session Viewer response shape remain
  unchanged; quaternion fields are not exposed by this increment.

### Issues

- [#33](https://github.com/maxsail-project/tackbar/issues/33) — VKX ingestion and canonical quaternion preservation

### Validation

Before release preparation, Issue #33 recorded accepted focused validation for
VKX parsing/orientation (36 tests), maneuver analytics (17 tests), the focused
parser/persistence/analytics group (134 tests), and the ingestion/provider/API
group (144 tests). It also recorded a clean `git diff --check`, technical and
human acceptance, and successful private real-sailing VKX v1.4 validation
without committing private sailing data.

Release preparation performed documentation consistency, completed-Issue
traceability, bilingual release-entry review, final diff and whitespace
checks. The complete product regression suite was not rerun during preparation.

Cross-format logical deduplication, FIT and GPX ingestion, Garmin Connect,
public quaternion API/Viewer exposure and new quaternion analytics remain out
of scope. Live production email ingestion and end-to-end production validation
of VKX/VKX.GZ remain pending. No tag, GitHub Release or production deployment
is part of release preparation.

---

## v0.7.4 Californian — Ingesta VKX y conservación del cuaternión canónico (Lista para release — validación de producción pendiente)

### Español

Añade Vakaros VKX como formato de track soportado y conserva telemetría de
orientación más rica en el track canónico de TackBar independiente del
proveedor.

### Añadido

* Los adjuntos Vakaros `.vkx` y `.vkx.gz` comprimidos con gzip se aceptan a
  través de las rutas existentes de adquisición OVH y Gmail mantenida, y
  continúan por el flujo común de ingesta, Activity y Session.
* El parser VKX v1.4 normaliza timestamp, posición, SOG y COG circular, y
  conserva el cuaternión de orientación original en los campos canónicos
  opcionales `quat_w`, `quat_x`, `quat_y` y `quat_z`.
* Los exports Vakaros CSV pueden aportar los mismos campos opcionales de
  cuaternión mediante `q_w`, `q_x`, `q_y` y `q_z`; el formato CSV/CSV.GZ
  existente sin ellos continúa soportado.
* Cuando la configuración del dispositivo VKX afirma inequívocamente que está
  fijado al marco del barco, HDG, HEEL y TRIM canónicos se derivan del
  cuaternión true-NED normalizado sin usar COG como sustituto del heading.

### Cambiado

* Los nuevos tracks canónicos persistidos usan el esquema ampliado de catorce
  columnas. Los tracks históricos de diez columnas siguen siendo legibles sin
  migración y exponen valores de cuaternión no disponibles en memoria.
* El dispatch del parser Vakaros y el reproceso de Activities reconocen ahora
  CSV, CSV.GZ, VKX y VKX.GZ, conservando el source `vakaros` de Activity y el
  comportamiento actual de duplicados por SHA-256 del fichero original.
* La API pública de Track de Activity y el formato de respuesta del Session
  Viewer permanecen sin cambios; este incremento no expone los campos de
  cuaternión.

### Issues

- [#33](https://github.com/maxsail-project/tackbar/issues/33) — VKX ingestion and canonical quaternion preservation

### Validación

Antes de preparar la release, el Issue #33 registró validación focalizada
aceptada para parsing/orientación VKX (36 tests), analítica de maniobras (17
tests), el grupo focalizado de parser/persistencia/analítica (134 tests) y el
grupo de ingesta/proveedor/API (144 tests). También registró un
`git diff --check` limpio, aceptación técnica y humana, y validación correcta
con un VKX v1.4 real y privado sin incorporar datos privados de navegación al
repositorio.

La preparación de la release comprobó la consistencia documental, la
trazabilidad de Issues completados, la entrada bilingüe, el diff final y los
espacios en blanco. La suite completa de regresión del producto no se volvió a
ejecutar durante la preparación.

La deduplicación lógica entre formatos, la ingesta FIT y GPX, Garmin Connect,
la exposición pública del cuaternión en API/Viewer y nuevas analíticas de
cuaternión permanecen fuera de alcance. La ingesta real por email y la
validación end-to-end en producción de VKX/VKX.GZ siguen pendientes. La
preparación no incluye ningún tag, GitHub Release ni despliegue a producción.

---

## v0.7.3 Californian — Return to Session (Release-ready — production validation pending)

### English

Closes the post-sailing submission loop by returning the Sailor directly to
the relevant TackBar Session after successful track processing.

### Added

* For deterministic first-track onboarding, the existing Welcome email sent
  after activation now presents the onboarding Session as the primary action
  and Personal TackBar as the secondary persistent navigation path.
* Each newly processed supported Activity from an already-ACTIVE Sailor now
  receives one direct Session-result email when its existing Session and
  Personal TackBar capabilities are usable.
* Durable operational notification state prevents duplicate result emails
  across repeated mailbox review, duplicate input, reprocessing and process
  recovery, without redefining Activity, Session or ingestion identity.

### Changed

* Deterministic onboarding context is preserved through later PENDING tracks,
  web acceptance, manual Admin confirmation and eligible Welcome resend. A
  legacy or manually initiated consent cycle without that context never
  guesses a Session.
* Result notification remains a non-authoritative discovery channel. Delivery
  success or failure does not change Activity processing, Session matching,
  consent, capabilities or Viewer visibility, and Personal TackBar remains the
  persistent fallback path.
* Existing capability routes, ACTIVE-only visibility, consent lifecycle,
  Session matching and OVH mailbox/outbound-mail semantics remain unchanged.

### Issues

- [#56](https://github.com/maxsail-project/tackbar/issues/56) — Send Session link after successful track processing

### Validation

Before release preparation, the validated implementation at
`a38863f8f288a3030775411bbf020d1c053610a2` passed implementation
review, the complete backend regression with 529 tests, manual validation and
`git diff --check`, with a clean working tree. Release preparation reran 69
focused backend tests covering Session-result notifications, Welcome email,
outbound mail and Admin consent-request behavior; all passed.

Live production deployment and end-to-end production validation of the
Session-result and enriched Welcome emails remain pending. No tag, GitHub
Release or production deployment is part of release preparation.

---

## v0.7.3 Californian — Regreso a la Session (Lista para release — validación de producción pendiente)

### Español

Cierra el ciclo posterior al envío de un track devolviendo al Sailor
directamente a la Session relevante de TackBar después de procesarlo
correctamente.

### Añadido

* En el onboarding determinista del primer track, el email de bienvenida
  existente que se envía tras la activación presenta ahora la Session de
  onboarding como acción principal y Personal TackBar como ruta secundaria y
  persistente de navegación.
* Cada nueva Activity soportada y procesada de un Sailor ya ACTIVE recibe ahora
  un único email directo con el resultado de la Session cuando sus capabilities
  existentes de Session y Personal TackBar son utilizables.
* Un estado operativo persistente de notificación evita emails de resultado
  duplicados ante revisiones repetidas del buzón, entradas duplicadas,
  reprocesos y recuperación de procesos, sin redefinir la identidad de
  Activity, Session ni ingesta.

### Cambiado

* El contexto determinista de onboarding se conserva ante tracks PENDING
  posteriores, aceptación web, confirmación manual desde Admin y reenvíos de
  bienvenida elegibles. Un ciclo de consentimiento legacy o iniciado
  manualmente sin ese contexto nunca intenta adivinar una Session.
* La notificación del resultado sigue siendo un canal de descubrimiento no
  autoritativo. Su éxito o fallo no cambia el procesamiento de Activity, el
  Session matching, el consentimiento, las capabilities ni la visibilidad del
  Viewer, y Personal TackBar continúa siendo la ruta persistente alternativa.
* Las rutas de capability existentes, la visibilidad solo para ACTIVE, el ciclo
  de consentimiento, el Session matching y las semánticas del buzón y correo
  saliente OVH permanecen sin cambios.

### Issues

- [#56](https://github.com/maxsail-project/tackbar/issues/56) — Send Session link after successful track processing

### Validación

Antes de preparar la release, la implementación validada en
`a38863f8f288a3030775411bbf020d1c053610a2` superó la revisión de
implementación, la regresión backend completa con 529 tests, la validación
manual y `git diff --check`, con el working tree limpio. Durante la preparación
se repitieron 69 tests backend focalizados sobre notificaciones de resultado de
Session, email de bienvenida, correo saliente y solicitudes de consentimiento
desde Admin; todos pasaron.

El despliegue real en producción y la validación end-to-end en producción de
los emails de resultado de Session y de bienvenida enriquecido permanecen
pendientes. La preparación no incluye ningún tag, GitHub Release ni despliegue
a producción.

---

## v0.7.2 Californian — Pilot Operations & Reliability (Release-ready — production validation pending)

### English

Improves the reliability and day-to-day operation of the existing OVH-backed
pilot while preserving Activity, Session, consent, capability, Viewer and
analytics semantics.

### Added

* Incremental OVH mailbox acquisition backed by a private persisted
  `UIDVALIDITY`/UID cursor. The first review examines the existing mailbox;
  later reviews normally fetch only newer messages, while current
  provider-message and ingestion-history deduplication remain authoritative.
* Privacy-safe mailbox-review diagnostics for supported, unsupported,
  malformed, already-known and failed outcomes, with bounded repeated-failure
  logging and recovery reporting across scheduled processes.
* A repository-owned systemd oneshot/timer that runs one existing mailbox
  review approximately two minutes after each completed cycle. Manual Admin
  review remains available as the operational fallback.
* A read-only runtime-data preflight command that checks ownership,
  readability and writability before an operator relies on the JSON/filesystem
  persistence layer.

### Changed

* Sailor deletion now rejects an incompatible runtime owner or unwritable
  mutation path before applying any deletion, and its CLI documents the
  service-compatible execution model.
* Successfully submitted OVH outbound messages now receive one best-effort
  IMAP append to the manually provisioned `TackBar-Sent` folder. SMTP remains
  the delivery authority, and archive failure does not alter consent, welcome
  email, delivery-state or retry semantics.
* GitHub Issues are now the canonical pending-work inventory, the GitHub
  Project supplies backlog ordering, and the single root roadmap provides a
  compact release-family-level view without committing future scope.

### Issues

- [#2](https://github.com/maxsail-project/tackbar/issues/2) — Preserve outbound OVH emails in a dedicated TackBar mailbox folder
- [#3](https://github.com/maxsail-project/tackbar/issues/3) — Prevent maintenance scripts from changing TackBar runtime ownership
- [#4](https://github.com/maxsail-project/tackbar/issues/4) — Improve mailbox review failure observability
- [#5](https://github.com/maxsail-project/tackbar/issues/5) — Add a runtime-data ownership and writability preflight
- [#7](https://github.com/maxsail-project/tackbar/issues/7) — Use incremental IMAP UID cursor for OVH mailbox review
- [#8](https://github.com/maxsail-project/tackbar/issues/8) — Automatically review the OVH mailbox on a periodic schedule
- [#51](https://github.com/maxsail-project/tackbar/issues/51) — Make GitHub Issues the canonical TackBar backlog
- [#52](https://github.com/maxsail-project/tackbar/issues/52) — Simplify and refresh TackBar roadmap

### Validation

The complete backend suite passed with 484 tests. Backend `compileall` and
`git diff --check` also passed. The release contains no frontend changes, so
frontend tests, typecheck and production build were not rerun.

Production installation and live validation of the systemd timer, incremental
mailbox review, runtime-data preflight and `TackBar-Sent` archival remain
pending. No tag, GitHub Release or production deployment is part of release
preparation.

---

## v0.7.2 Californian — Operaciones y fiabilidad del piloto (Lista para release — validación de producción pendiente)

### Español

Mejora la fiabilidad y la operación cotidiana del piloto existente basado en
OVH, preservando las semánticas de Activity, Session, consentimiento,
capabilities, Viewer y analítica.

### Añadido

* Adquisición incremental del buzón OVH respaldada por un cursor privado y
  persistido de `UIDVALIDITY`/UID. La primera revisión examina el buzón
  existente; las posteriores normalmente obtienen solo mensajes nuevos,
  mientras la deduplicación actual por mensaje de proveedor e historial de
  ingestión sigue siendo autoritativa.
* Diagnósticos de revisión del buzón seguros para la privacidad para resultados
  soportados, no soportados, malformados, ya conocidos y fallidos, con logging
  acotado de fallos repetidos e informe de recuperación entre procesos
  programados.
* Un servicio oneshot y timer de systemd versionados en el repositorio que
  ejecutan una revisión existente del buzón aproximadamente dos minutos después
  de completar cada ciclo. La revisión manual desde Admin sigue disponible como
  alternativa operativa.
* Un comando de preflight de datos runtime, de solo lectura, que comprueba
  propiedad, lectura y escritura antes de que un operador dependa de la
  persistencia JSON/filesystem.

### Cambiado

* La eliminación de Sailor ahora rechaza un propietario runtime incompatible o
  una ruta de mutación no escribible antes de aplicar cualquier eliminación, y
  su CLI documenta el modelo de ejecución compatible con el servicio.
* Los mensajes salientes enviados correctamente por OVH reciben ahora un único
  intento best-effort de IMAP append a la carpeta `TackBar-Sent` provisionada
  manualmente. SMTP sigue siendo la autoridad de entrega, y un fallo de archivo
  no altera el consentimiento, el email de bienvenida, el estado de entrega ni
  las semánticas de reintento.
* GitHub Issues es ahora el inventario canónico de trabajo pendiente, GitHub
  Project proporciona el orden del backlog y el único roadmap raíz ofrece una
  vista compacta por familias de release sin comprometer alcance futuro.

### Issues

- [#2](https://github.com/maxsail-project/tackbar/issues/2) — Preserve outbound OVH emails in a dedicated TackBar mailbox folder
- [#3](https://github.com/maxsail-project/tackbar/issues/3) — Prevent maintenance scripts from changing TackBar runtime ownership
- [#4](https://github.com/maxsail-project/tackbar/issues/4) — Improve mailbox review failure observability
- [#5](https://github.com/maxsail-project/tackbar/issues/5) — Add a runtime-data ownership and writability preflight
- [#7](https://github.com/maxsail-project/tackbar/issues/7) — Use incremental IMAP UID cursor for OVH mailbox review
- [#8](https://github.com/maxsail-project/tackbar/issues/8) — Automatically review the OVH mailbox on a periodic schedule
- [#51](https://github.com/maxsail-project/tackbar/issues/51) — Make GitHub Issues the canonical TackBar backlog
- [#52](https://github.com/maxsail-project/tackbar/issues/52) — Simplify and refresh TackBar roadmap

### Validación

La suite backend completa pasó con 484 tests. También pasaron `compileall` del
backend y `git diff --check`. La release no contiene cambios frontend, por lo
que no se repitieron sus tests, typecheck ni build de producción.

La instalación y validación real en producción del timer de systemd, la
revisión incremental del buzón, el preflight de datos runtime y el archivo en
`TackBar-Sent` permanecen pendientes. La preparación de la release no incluye
ningún tag, GitHub Release ni despliegue a producción.

---

## v0.7.1 Californian — Analysis Window Maneuver Metrics (Release-ready — production validation pending)

### English

Makes the most useful metrics for an explicitly selected maneuver visible in
the compact Analysis Window context while preserving the v0.7.0 analytical,
replay and Activity/Session semantics.

### Changed

* Selecting a Primary or Comparison maneuver now shows its Loss in metres,
  equivalent Loss in seconds and Recovery time directly beneath the compact
  summary for the Activity that owns the event.
* Selected-maneuver detail uses the existing formatting and unavailable-value
  behavior, remains tied to explicit selection, and disappears when selection
  is cleared or no longer belongs to the displayed Analysis Window.
* Compact summaries retain the existing whole-degree Dominant COG value while
  omitting only the visible `COG` label to preserve narrow mobile space.
* Added specialized Release Publisher and Release Preparer governance, with an
  independent review gate and closed-issue traceability for new releases.

### Issues

- [#20](https://github.com/maxsail-project/tackbar/issues/20) — Show selected maneuver metrics in Analysis Window
- [#21](https://github.com/maxsail-project/tackbar/issues/21) — Allow specialized Release Publisher to publish approved GitHub releases
- [#22](https://github.com/maxsail-project/tackbar/issues/22) — Introduce specialized Release Preparer and CHANGELOG issue traceability

### Validation

The complete frontend suite passed with 302 tests across 25 test files,
together with TypeScript typecheck and the production build. The product
increment is frontend-only; backend analytics, API, persistence and domain
behavior are unchanged.

The production build reports the existing advisory for a JavaScript chunk over
500 kB; it does not fail the build. Production deployment and production
Viewer validation remain pending.

---

## v0.7.1 Californian — Métricas de maniobra en Analysis Window (Lista para release — validación de producción pendiente)

### Español

Hace visibles las métricas más útiles de una maniobra seleccionada
explícitamente en el contexto compacto de Analysis Window, preservando las
semánticas analíticas, de replay y de Activity/Session de v0.7.0.

### Cambiado

* Seleccionar una maniobra Primary o Comparison muestra ahora su Loss en
  metros, Loss equivalente en segundos y tiempo de recuperación directamente
  bajo el resumen compacto de la Activity propietaria del evento.
* El detalle de la maniobra seleccionada reutiliza el formato y comportamiento
  de valores no disponibles existentes, permanece ligado a la selección
  explícita y desaparece cuando se borra o deja de pertenecer a la Analysis
  Window mostrada.
* Los resúmenes compactos conservan el Dominant COG existente redondeado a
  grados enteros, omitiendo solo la etiqueta visible `COG` para preservar el
  espacio móvil estrecho.
* Se añadió la gobernanza especializada de Release Publisher y Release
  Preparer, con revisión independiente y trazabilidad a issues cerradas para
  nuevas releases.

### Issues

- [#20](https://github.com/maxsail-project/tackbar/issues/20) — Show selected maneuver metrics in Analysis Window
- [#21](https://github.com/maxsail-project/tackbar/issues/21) — Allow specialized Release Publisher to publish approved GitHub releases
- [#22](https://github.com/maxsail-project/tackbar/issues/22) — Introduce specialized Release Preparer and CHANGELOG issue traceability

### Validación

La suite frontend completa pasó con 302 tests en 25 archivos de tests, junto
con el typecheck de TypeScript y la build de producción. El incremento de
producto es solo frontend; la analítica backend, API, persistencia y
comportamiento de dominio permanecen sin cambios.

La build de producción informa del aviso existente por un chunk JavaScript de
más de 500 kB; no hace fallar la build. El despliegue y la validación del Viewer
en producción permanecen pendientes.

---

## v0.7.0 Californian — Collaborative Debrief Analytics (Release-ready — production validation pending)

### English

Adds neutral, Vakaros-based maneuver analytics to the existing collaborative
Session Viewer without changing Activity, Session, consent or replay semantics.

### Added

* Backend-owned maneuver detection over complete canonical HDG telemetry, with
  circular-angle handling, explicit gap/sample-quality rules and supporting
  COG/HEEL/SOG context where available. Detected events remain neutral
  maneuvers rather than automatic tack/gybe classifications.
* Deterministic maneuver metrics for timestamps, duration, circular HDG change,
  entry/minimum/exit SOG, recovery time and constant-entry-reference Loss in
  metres and equivalent seconds. Missing inputs remain unavailable.
* Strict per-Activity analytical artifacts with canonical-track SHA-256 and
  algorithm-version invalidation, lazy regeneration and a capability-scoped
  API that preserves ACTIVE-only shared visibility.
* Primary/Comparison maneuver markers on the Analysis Window SOG timeline and
  a collapsible, sortable Maneuvers table linked to the shared replay clock.

### Changed

* Selecting a timeline marker or table row now moves shared `playbackTime` to
  the event center, highlights the row and focuses the relevant Activity in the
  visible map area above the fixed telemetry overlay.
* The compact Analysis Window summaries include clearly labelled Dominant COG
  using the existing Summary value and whole-degree rounding.
* The Maneuvers table prioritizes Loss and Recovery, uses compact numeric
  alignment, keeps its header sticky within the table container and preserves
  horizontal scrolling on narrow screens.
* Analysis Window replay controls, marker guides, map telemetry and summary
  hierarchy were refined for the mobile collaborative-debrief flow.

### Validation

The complete backend regression passed with 433 tests, including maneuver
detection, metrics, persistence/version invalidation and shared API behavior.
The complete frontend suite passed with 297 tests, together with TypeScript
typecheck and the production build. Backend `compileall` and `git diff --check`
also passed.

The production build reports the existing advisory for a JavaScript chunk over
500 kB; it does not fail the build. Production deployment, real production
capability access and production Viewer validation remain pending.

---

## v0.7.0 Californian — Analítica para el debriefing colaborativo (Lista para release — validación de producción pendiente)

### Español

Añade analítica neutral de maniobras basada en Vakaros al Session Viewer
colaborativo existente sin cambiar las semánticas de Activity, Session,
consentimiento o replay.

### Añadido

* Detección backend de maniobras sobre la telemetría HDG canónica completa, con
  tratamiento circular de ángulos, reglas explícitas de gaps/calidad de muestras
  y contexto COG/HEEL/SOG cuando está disponible. Los eventos siguen siendo
  maniobras neutrales y no clasificaciones automáticas de virada/trasluchada.
* Métricas deterministas de timestamps, duración, cambio circular de HDG, SOG de
  entrada/mínima/salida, recuperación y Loss con referencia constante a la SOG
  de entrada en metros y segundos equivalentes. Los datos ausentes permanecen
  no disponibles.
* Artefactos analíticos estrictos por Activity con SHA-256 del track canónico,
  invalidación por versión del algoritmo, regeneración lazy y una API limitada
  por capability que conserva la visibilidad compartida solo para ACTIVE.
* Marcadores de maniobra Primary/Comparison en la timeline SOG de Analysis
  Window y una tabla colapsable y ordenable conectada al reloj compartido.

### Cambiado

* Seleccionar un marcador o fila mueve el `playbackTime` compartido al centro
  del evento, destaca la fila y enfoca la Activity relevante en el área visible
  del mapa por encima del overlay fijo de telemetría.
* Los resúmenes compactos de Analysis Window incluyen Dominant COG claramente
  etiquetado, reutilizando el valor y redondeo entero existentes de Summary.
* La tabla de Maneuvers prioriza Loss y Recovery, alinea cifras de forma
  compacta, mantiene el header sticky dentro de su contenedor y conserva el
  scroll horizontal en pantallas estrechas.
* Se refinaron controles de replay, guías de marcadores, telemetría de mapa y
  jerarquía del resumen para el flujo móvil de debriefing colaborativo.

### Validación

La regresión backend completa pasó con 433 tests, incluida la detección de
maniobras, métricas, persistencia/invalidación por versión y comportamiento de
la API compartida. La suite frontend completa pasó con 297 tests, junto con el
typecheck de TypeScript y la build de producción. También pasaron `compileall`
del backend y `git diff --check`.

La build de producción informa del aviso existente por un chunk JavaScript de
más de 500 kB; no hace fallar la build. El despliegue, el acceso real mediante
capability y la validación del Viewer en producción permanecen pendientes.

---

## v0.6.7 Mahon — Viewer Visual Polish

### English

Focused Session Viewer visual refinement for clearer, more stable map replay
telemetry on mobile and tablet without changing Viewer, Activity or Session
semantics.

### Changed

* Replaced the generic boat marker with a custom sailboat silhouette, retaining
  COG rotation, the Primary/Comparison activity colors and a white outline for
  map contrast.
* Reworked the map overlay as a compact, neutral telemetry table with
  de-emphasized GPS/UTC time and color indicators for Primary and Comparison.
* Map COG is displayed as a circularly normalized, rounded whole degree while
  existing chart and Summary formatting remain unchanged.
* Fixed instantaneous map telemetry now presents SOG, COG, HEEL and TRIM from
  the same nearest replay sample. Missing values remain unavailable, and signed
  HEEL/TRIM values retain their sign without added interpretation.
* Stabilized the overlay and telemetry-column dimensions so replay changes in
  digits, signs or missing values do not resize the card or shift the Primary
  and Comparison columns.

### Validation

Focused TrackMap and replay-presentation regression passed with 22 tests.

The complete frontend release gate passed with 196 tests, TypeScript typecheck,
the production build and `git diff --check`.

Local headless-browser validation covered one-Activity and two-Activity
layouts, positive, negative and unavailable HEEL/TRIM values, SOG/COG digit
changes, and the mobile/tablet CSS breakpoints. The validated geometry remained
stable at 138 px for the card, with 28 px metric and 48 px value columns.

Production deployment and production Viewer validation remain pending.

---

## v0.6.7 Mahon — Pulido visual del Viewer

### Español

Refinamiento visual focalizado del Session Viewer para presentar telemetría de
replay en el mapa con mayor claridad y estabilidad en móvil y tablet, sin
cambiar las semánticas de Viewer, Activity o Session.

### Cambiado

* Se sustituyó el marcador genérico por una silueta personalizada de velero,
  conservando la rotación COG, los colores de Activity para Primary/Comparison
  y un contorno blanco para mantener el contraste sobre el mapa.
* Se reorganizó el overlay del mapa como una tabla compacta y neutral de
  telemetría, con la hora GPS/UTC en segundo plano visual e indicadores de color
  para Primary y Comparison.
* El COG del mapa se muestra como grado entero redondeado y normalizado
  circularmente, sin modificar el formato existente de gráficos ni Summary.
* La telemetría instantánea fija del mapa presenta ahora SOG, COG, HEEL y TRIM
  de la misma muestra de replay más cercana. Los valores ausentes permanecen no
  disponibles y HEEL/TRIM conservan su signo sin interpretación añadida.
* Se estabilizaron las dimensiones del recuadro y de las columnas de telemetría
  para que los cambios de dígitos, signos o valores ausentes durante el replay
  no redimensionen la tarjeta ni desplacen las columnas Primary y Comparison.

### Validación

La regresión focalizada de TrackMap y presentación de replay pasó con 22 tests.

El gate frontend completo pasó con 196 tests, typecheck de TypeScript, build de
producción y `git diff --check`.

La validación local con navegador headless cubrió layouts con una y dos
Activities, valores HEEL/TRIM positivos, negativos y ausentes, cambios de
dígitos en SOG/COG y los breakpoints CSS de móvil/tablet. La geometría validada
se mantuvo estable en 138 px para el recuadro, con columnas de métrica de 28 px
y de valores de 48 px.

El despliegue y la validación del Viewer en producción permanecen pendientes.

---

## v0.6.6 Mahon — Attachment-driven Email Ingestion

### English

Small operational hotfix that removes the legacy requirement for the email
Subject to end in `.csv` or `.csv.gz`.

### Fixed

* Track email eligibility is determined by the supported attachment rather than
  by the email Subject.
* Natural human-written Subjects are accepted when the message contains exactly
  one supported `.csv` or `.csv.gz` attachment.
* OVH and Gmail acquisition apply the same attachment-driven eligibility rule.
* Unsupported attachments remain unsupported even when the Subject looks like a
  track filename.
* Existing Activity, Session, ingestion-history, deduplication and consent
  semantics remain unchanged.

### Validation

Focused backend regression for provider acquisition and ingestion passed before
release preparation.

Production validation of a real arbitrary-subject email remains pending until
deployment.

---

## v0.6.6 Mahon — Ingesta de email basada en adjuntos

### Español

Pequeño hotfix operativo que elimina el requisito heredado de que el Subject del
email termine en `.csv` o `.csv.gz`.

### Corregido

* La elegibilidad de un email con track se determina por el adjunto soportado y
  no por el Subject del email.
* Se aceptan Subjects naturales escritos por personas cuando el mensaje contiene
  exactamente un adjunto `.csv` o `.csv.gz` soportado.
* La adquisición mediante OVH y Gmail aplica la misma regla de elegibilidad
  basada en adjuntos.
* Los adjuntos no soportados siguen sin estar soportados aunque el Subject parezca
  el nombre de un archivo de track.
* Las semánticas existentes de Activity, Session, historial de ingesta,
  deduplicación y consentimiento permanecen sin cambios.

### Validación

La regresión backend focalizada de adquisición mediante proveedores e ingesta
pasó antes de preparar la release.

La validación en producción de un email real con Subject arbitrario permanece
pendiente hasta el despliegue.

---

## v0.6.5 Mahon — Simplified Pilot Onboarding & Web Consent (Release-ready — production validation pending)

### English

Implementation complete; production validation pending. v0.6.5 simplifies
pilot onboarding by allowing the first supported track sent to
`share@tackbar.eu` to initiate technical onboarding while keeping consent as a
separate, explicit decision.

### Added

* Track-first pilot onboarding from successfully processed supported tracks.
* Persisted, purpose-specific Consent Requests bound to their agreement version,
  with high-entropy capability URLs that remain valid for exactly 28 days.
* A bilingual consent decision at `/consent/<token>` and bilingual canonical
  participation conditions at `/consent/conditions` in the TackBar app.
* Explicit web activation from `PENDING` to `ACTIVE`, reusing the established
  Sailor consent and activation path.
* One automatic bilingual consent-request email attempt after successful
  supported-track ingestion for an eligible pending consent cycle.
* Consent Request operational status in Admin, including safe delivery state.
* Explicit Admin resend for a valid request and reissue for an expired request.
* The existing controlled manual Admin consent-confirmation fallback for every
  `PENDING` Sailor.

### Operational behavior

* Activities belonging to `PENDING` Sailors may be ingested, persisted and
  matched to Sessions while remaining excluded from shared Session responses.
* Sending a track, opening a consent link or viewing the conditions is not
  consent; an explicit affirmative confirmation is required.
* Repeated submission of an accepted request is idempotent and does not create
  another activation, consent grant or activation side effect.
* Processing another track for an `ACTIVE` Sailor does not send another consent
  request.
* A valid supported track from a `REVOKED` Sailor starts a new `PENDING`
  consent cycle without granting consent.
* Admin resend reuses the current valid request and token without extending its
  lifetime; expired reissue creates a new request and token while preserving
  the previous request as history.
* Consent-request email failure has no automatic retry. Recovery remains an
  explicit Admin action.

### Preserved

* Existing Sailor → Activity → Session semantics and Session matching.
* Backend-enforced `ACTIVE`-only shared Session visibility.
* Personal TackBar and Session capability, expiration and renewal semantics.
* v0.6.4 Mahon activation and welcome-email behavior.
* Controlled manual Admin consent confirmation.
* Current Vakaros CSV/CSV.GZ ingestion.
* `tackbar-web` remains outside the consent lifecycle.

### Failure isolation

* Consent-request SMTP failure does not discard or fail an otherwise successful
  Activity ingestion, activate consent, change Session matching or mutate
  Personal or Session capabilities.
* Welcome-email failure still does not roll back `ACTIVE` consent.
* Failed request delivery remains visible through safe Admin operational state,
  and explicit Admin recovery remains available without exposing the token or
  provider details.

### Fixed

* Interrupted web-consent activation is now fully recoverable. When explicit
  acceptance has already been persisted but Session capability creation,
  Personal TackBar capability creation or another post-activation effect is
  interrupted, TackBar safely completes the remaining activation work without
  creating another consent grant, rotating existing capabilities or duplicating
  a successfully delivered welcome email.
* Public consent recovery no longer reports participation as confirmed while an
  accepted activation remains incomplete. `GET` may complete only the
  idempotent post-activation work of an already persisted explicit acceptance;
  it never performs `PENDING` → `ACTIVE` or creates `CONSENT_GRANTED`.
* Automatic consent-request delivery now respects any successful delivery in
  the current pending consent cycle, including an explicit Admin send, avoiding
  duplicate automatic emails.
* An expired current Consent Request no longer causes later successful track
  ingestion to fail during automatic consent-request orchestration. TackBar
  leaves the request unchanged and recovery remains an explicit Admin reissue
  operation.

### Validation

Focused backend and frontend consent, Admin, ingestion, capability and
visibility checks passed, together with backend compile, frontend typecheck,
frontend production build and `git diff --check`.

Focused regression additionally covered interrupted web-consent activation
recovery, preservation of consent/capability idempotency, Admin-first consent
request delivery, expired Consent Requests and consent-cycle isolation for
automatic delivery eligibility.

Real production deployment, real OVH SMTP consent-request delivery and the
complete v0.6.5 production flow remain pending. Production PASS is not claimed.

---

## v0.6.5 Mahon — Onboarding simplificado del piloto y consentimiento web (Lista para release — validación de producción pendiente)

### Español

Implementación completa; validación de producción pendiente. v0.6.5 simplifica
el onboarding del piloto permitiendo que el primer track soportado enviado a
`share@tackbar.eu` inicie el onboarding técnico, manteniendo el consentimiento
como una decisión explícita y separada.

### Añadido

* Onboarding track-first del piloto a partir de tracks soportados procesados
  correctamente.
* Consent Requests persistidas, específicas para este propósito y vinculadas a
  su versión de acuerdo, con capability URLs de alta entropía válidas durante
  exactamente 28 días.
* Decisión de consentimiento bilingüe en `/consent/<token>` y condiciones
  canónicas bilingües en `/consent/conditions` dentro de la aplicación TackBar.
* Activación web explícita de `PENDING` a `ACTIVE`, reutilizando el flujo
  establecido de consentimiento y activación de Sailor.
* Un intento automático de correo bilingüe de solicitud de consentimiento tras
  la ingesta correcta de un track soportado para un ciclo pendiente elegible.
* Estado operativo de Consent Request en Admin, incluido el estado seguro de
  entrega.
* Reenvío Admin explícito de una solicitud válida y reemisión de una solicitud
  expirada.
* El fallback existente de confirmación manual controlada desde Admin para
  cualquier Sailor `PENDING`.

### Comportamiento operativo

* Las Activities de Sailors `PENDING` pueden ingerirse, persistirse y asociarse
  a Sessions, pero permanecen excluidas de las respuestas de Sessions
  compartidas.
* Enviar un track, abrir un enlace de consentimiento o consultar las condiciones
  no constituye consentimiento; se requiere una confirmación afirmativa
  explícita.
* El envío repetido de una solicitud ya aceptada es idempotente y no crea otra
  activación, concesión de consentimiento ni efecto secundario de activación.
* Procesar otro track de un Sailor `ACTIVE` no envía otra solicitud de
  consentimiento.
* Un track soportado válido de un Sailor `REVOKED` inicia un nuevo ciclo
  `PENDING` sin conceder consentimiento.
* El reenvío Admin reutiliza la solicitud y el token válidos actuales sin
  ampliar su vigencia; la reemisión de una solicitud expirada crea una nueva
  solicitud y token conservando la anterior como historial.
* Un fallo del correo de solicitud de consentimiento no tiene reintento
  automático. La recuperación sigue siendo una acción Admin explícita.

### Preservado

* Las semánticas existentes Sailor → Activity → Session y el Session matching.
* La visibilidad compartida exclusiva para `ACTIVE`, aplicada en backend.
* Las semánticas de Personal TackBar y de capability, expiración y renovación
  de Session.
* El comportamiento de activación y correo de bienvenida de v0.6.4 Mahon.
* La confirmación manual controlada de consentimiento desde Admin.
* La ingesta actual de Vakaros CSV/CSV.GZ.
* `tackbar-web` permanece fuera del ciclo de consentimiento.

### Aislamiento de fallos

* Un fallo SMTP de la solicitud de consentimiento no descarta ni hace fallar
  una ingesta de Activity correcta, no activa el consentimiento, no cambia el
  Session matching y no modifica capabilities Personal o de Session.
* Un fallo del correo de bienvenida sigue sin revertir el consentimiento
  `ACTIVE`.
* El fallo de entrega permanece visible mediante estado operativo seguro en
  Admin, y la recuperación Admin explícita sigue disponible sin exponer el
  token ni detalles del proveedor.

### Corregido

* La activación interrumpida del consentimiento web es ahora completamente
  recuperable. Cuando la aceptación explícita ya quedó persistida pero se
  interrumpe la creación de la capability de Session, la capability de Personal
  TackBar u otro efecto posterior a la activación, TackBar completa de forma
  segura el trabajo restante sin crear una nueva concesión de consentimiento,
  rotar capabilities existentes ni duplicar un correo de bienvenida ya
  entregado correctamente.
* La recuperación pública del consentimiento ya no informa la participación
  como confirmada mientras una activación aceptada siga incompleta. `GET` puede
  completar únicamente el trabajo idempotente posterior a una aceptación
  explícita ya persistida; nunca realiza `PENDING` → `ACTIVE` ni crea
  `CONSENT_GRANTED`.
* El envío automático de solicitudes de consentimiento respeta ahora cualquier
  entrega correcta del ciclo `PENDING` actual, incluido un envío explícito desde
  Admin, evitando correos automáticos duplicados.
* Una Consent Request actual expirada ya no provoca que una ingesta de track
  correctamente procesada falle durante la orquestación automática de la
  solicitud de consentimiento. TackBar conserva la solicitud sin cambios y la
  recuperación sigue siendo una operación explícita de reissue desde Admin.

### Validación

Pasaron las comprobaciones focalizadas backend y frontend de consentimiento,
Admin, ingesta, capabilities y visibilidad, junto con compile del backend,
typecheck frontend, build frontend de producción y `git diff --check`.

La regresión focalizada cubrió además la recuperación de activaciones web de
consentimiento interrumpidas, la preservación de la idempotencia de
consentimiento/capabilities, los envíos Admin previos a la ingesta, las Consent
Requests expiradas y el aislamiento entre ciclos para la elegibilidad del envío
automático.

El despliegue real en producción, la entrega real de la solicitud mediante SMTP
OVH y el flujo completo de producción v0.6.5 siguen pendientes. No se afirma
PASS de producción.

---

## v0.6.4 Mahon — Sailor Activation Welcome Email (Release-ready — production validation pending)

### English

Implementation complete; production validation pending. The single functional
objective is an operational welcome email after successful Admin Sailor consent
confirmation. Focused implementation checks passed during development; real
production SMTP/manual validation remains pending.

### Added

* Automatic welcome email after successful Sailor activation.
* Authenticated OVH SMTP outbound support with runtime configuration.
* Configured public TackBar application origin for Personal links.
* Persisted welcome-email delivery state.
* Admin delivery status and explicit resend.
* The current Personal TackBar link in the bilingual message.

### Refined

* Approved personal welcome-email copy in Maxi's first-person voice.
* Sailor Session-history card hierarchy.
* COG-oriented compact boat/hull replay markers.
* Stable map viewport when only Analysis Window bounds change.

### Preserved

* SMTP failure does not roll back ACTIVE consent.
* Sending does not regenerate the Personal TackBar capability.
* Existing ingestion, Session, Viewer and consent semantics remain unchanged
  except for the explicitly delivered presentation improvements.
* Session matching, shared Session authorization and Viewer analytical semantics
  remain unchanged.

### Included from post-v0.6.3 work

* Sailor detail Session history cards now separate sailing date/time, capability
  state, Activity/expiry metadata and Session access for a clearer mobile-first
  hierarchy, with correct `Activity` / `Activities` wording.

### Validation

Focused implementation checks passed during development. Real production
SMTP/manual validation remains pending; production PASS is not claimed.

---

## v0.6.4 Mahon — Correo de bienvenida tras la activación de Sailor (Lista para release — validación de producción pendiente)

### Español

Implementación completa; validación de producción pendiente. El único objetivo
funcional es el correo de bienvenida operativo después de la confirmación de
consentimiento de Sailor desde Admin. Las comprobaciones focalizadas de
implementación pasaron durante el desarrollo; la validación SMTP/manual real de
producción sigue pendiente.

### Añadido

* Correo de bienvenida automático tras la activación de Sailor.
* Soporte SMTP autenticado de OVH con configuración runtime.
* Origen público configurado de TackBar para los enlaces Personal.
* Estado persistido de entrega del correo.
* Estado de entrega y reenvío explícito desde Admin.
* Enlace Personal TackBar actual en el mensaje bilingüe.

### Refinado

* Copy personal aprobado del correo, en primera persona de Maxi.
* Jerarquía de las cards del historial de Session de Sailor.
* Marcadores compactos de barco/casco orientados por COG.
* Viewport estable del mapa al cambiar únicamente los límites de Analysis Window.

### Conservado

* Un fallo SMTP no revierte el consentimiento `ACTIVE`.
* El envío no regenera la capability de Personal TackBar.
* Las semánticas existentes de ingesta, Session, Viewer y consentimiento
  permanecen sin cambios, salvo las mejoras de presentación entregadas
  explícitamente.
* El matching de Sessions, la autorización de Sessions compartidas y las
  semánticas analíticas del Viewer permanecen sin cambios.

### Incluido de trabajo posterior a v0.6.3

* Las cards del historial de Session en el detalle de Sailor separan fecha/hora
  de navegación, estado de capability, metadata de Activity/expiración y acceso
  a Session para una jerarquía mobile-first más clara, con el uso correcto de
  `Activity` / `Activities`.

### Validación

Las comprobaciones focalizadas de implementación pasaron durante el desarrollo.
La validación SMTP/manual real de producción sigue pendiente; no se afirma PASS.

---

## v0.6.3 Mahon — Usability & Maintenance

### English

TackBar v0.6.3 is a focused mobile and tablet corrective release for the visual temporal zoom introduced in v0.6.2.

### Fixed

* Time-series charts now use Pointer Events for touch, stylus and mouse press-drag-release zoom selection.
* Pointer capture and cancellation handling keep chart selection local and prevent stale selections when an interaction is cancelled or loses capture.
* Admin Session capability links use the shorter responsive microcopy `Open session` instead of `Open shared Session`.
* Session Viewer Activity selectors hide the domain of email-derived labels while retaining `@`.
* Admin navigation now follows `Ingestions → Sailors → Sessions`, with Ingestions as the default section after access.

### Improved

* The deployment workflow uses `actions/checkout@v5`.

### Preserved

* Zoom remains local presentation state and does not change the Analysis Window, map, Summary, replay or shared `playbackTime`.
* Individual SOG + COG chart axes, colors, circular COG handling, APIs, persistence and existing comparison-chart semantics remain unchanged.

### Validated

Focused temporal zoom and Individual Analysis checks passed, together with frontend typecheck, production build and `git diff --check`. No full repository regression suite is claimed for this release.

---

## v0.6.3 Mahon — Usabilidad y mantenimiento

### Español

TackBar v0.6.3 es una release correctiva focalizada para móvil y tablet del zoom temporal visual introducido en v0.6.2.

### Corregido

* Los gráficos temporales usan ahora Pointer Events para la selección de zoom mediante pulsar, arrastrar y soltar con toque, lápiz o ratón.
* La captura de puntero y el manejo de cancelación mantienen la selección dentro del gráfico y evitan estados obsoletos cuando se cancela una interacción o se pierde la captura.
* Los enlaces de capability de Session en Admin usan el microcopy responsive más corto `Open session` en lugar de `Open shared Session`.
* Los selectores de Activity en Session Viewer ocultan el dominio de las etiquetas derivadas del email y conservan `@`.
* La navegación de Admin sigue ahora `Ingestions → Sailors → Sessions`, con Ingestions como sección inicial tras el acceso.

### Mejorado

* El workflow de despliegue usa `actions/checkout@v5`.

### Preservado

* El zoom sigue siendo estado local de presentación y no cambia Analysis Window, mapa, Summary, replay ni el `playbackTime` compartido.
* Los ejes, colores y tratamiento circular de COG del gráfico individual SOG + COG, las APIs, la persistencia y la semántica del gráfico de comparación existente permanecen sin cambios.

### Validado

Pasaron las comprobaciones focalizadas de zoom temporal e Individual Analysis, además del typecheck frontend, build de producción y `git diff --check`. No se afirma una regresión completa del repositorio para esta release.

---

## v0.6.2 Mahon — Viewer & Admin Usability

### English

TackBar v0.6.2 is a focused usability release that improves individual Session Viewer analysis and clarifies operational Admin context while preserving the validated v0.6.1 OVH mailbox baseline.

### Added

* Individual Analysis inside the existing Session Viewer with one dual-axis SOG + COG chart per selected Activity.
* Visual-only temporal zoom with Reset and independent zoom state per chart.
* Current Sailor consent status in the Admin Ingestion `Result` section.

### Improved

* Individual charts share the GPS/UTC X axis, use SOG in knots on the primary Y axis and COG on a fixed 0°–360° secondary Y axis.
* Admin Session cards present prominent `ACTIVE` / `EXPIRED` lifetime status, expiration date and remaining days separately from Shared capability state.
* Admin Ingestion `Processed` / `Failed` badges use the established positive/negative Admin status language, while Sailor status is labelled explicitly as `Sailor status`.

### Design

* Individual Analysis remains inside the existing Session Viewer; it does not introduce a separate Activity Viewer or persisted analytics.
* Temporal zoom is presentation-only and does not change the Analysis Window, map, Summary, replay or shared `playbackTime`.
* Sailor consent status in an Ingestion is current derived context and is not persisted as an Ingestion snapshot.
* Session lifetime is derived only from `expires_at` and remains independent from capability state.
* Activity identity, Session matching and membership, consent lifecycle, ACTIVE-only shared visibility, capability and renewal semantics, persistence, ingestion processing and existing comparison chart behavior remain unchanged.
* COG circular-angle semantics remain unchanged.

### Validated

Focused regression checks for Individual Analysis, temporal chart zoom, Admin Ingestion and Admin Session usability passed, together with frontend typecheck, production build and `git diff --check`. No full repository regression suite is claimed for this release.

---

## v0.6.2 Mahon — Usabilidad de Viewer y Admin

### Español

TackBar v0.6.2 es una release focalizada de usabilidad que mejora el análisis individual en el Session Viewer y aclara el contexto operativo de Admin, preservando la baseline validada de v0.6.1 con buzón OVH.

### Añadido

* Individual Analysis dentro del Session Viewer existente, con un chart dual SOG + COG por cada Activity seleccionada.
* Zoom temporal visual con Reset y estado de zoom independiente por chart.
* Estado actual de consentimiento del Sailor en la sección `Result` de Admin Ingestion.

### Mejorado

* Los charts individuales comparten el eje GPS/UTC, usan SOG en nudos en el eje Y primario y COG en un eje Y secundario fijo de 0°–360°.
* Las cards de Admin Session muestran de forma prominente el estado de vigencia `ACTIVE` / `EXPIRED`, la expiración y los días restantes, separado del estado de Shared capability.
* Los badges `Processed` / `Failed` de Admin Ingestion reutilizan el lenguaje visual positivo/negativo existente; el consentimiento se etiqueta explícitamente como `Sailor status`.

### Diseño

* Individual Analysis permanece dentro del Session Viewer existente; no introduce un Activity Viewer separado ni analytics persistidos.
* El zoom temporal es solo de presentación y no cambia Analysis Window, mapa, Summary, replay ni `playbackTime` compartido.
* El estado de consentimiento del Sailor en una Ingestion es contexto actual derivado y no se persiste como snapshot de la Ingestion.
* La vigencia de Session se deriva únicamente de `expires_at` y permanece independiente del estado de capability.
* Se mantienen sin cambios identidad y membresía de Activity/Session, Session matching, ciclo de consentimiento, visibilidad compartida exclusiva para `ACTIVE`, semánticas de capability y renovación, persistencia, procesamiento de ingestas y chart de comparación existente.
* Se mantienen las semánticas circulares de COG.

### Validado

Pasaron las comprobaciones focalizadas de Individual Analysis, zoom temporal, Admin Ingestion y Admin Session, además del typecheck frontend, build de producción y `git diff --check`. No se afirma una regresión completa del repositorio para esta release.

---

## v0.6.1 Mahon — OVH Mailbox Ingestion

### English

TackBar v0.6.1 replaces Gmail as the operational production mailbox with `share@tackbar.eu` on OVHcloud Zimbra, while preserving the existing provider-independent ingestion pipeline and established TackBar product semantics.

### Added

* OVHcloud Zimbra mailbox acquisition through IMAP over TLS at `imap.mail.ovh.net:993`.
* Runtime-configured mailbox provider selection using `TACKBAR_MAILBOX_PROVIDER`.
* Runtime OVH mailbox configuration for host, port, username and password, with credentials kept outside the repository.
* OVH email adapter that converts real mailbox messages into the existing `InboundEmail` boundary.
* Stable OVH provider-message identity based on IMAP `UIDVALIDITY + UID` under a distinct provider key.
* Focused regression coverage for the OVH adapter, provider selection, provider-message identity/deduplication and the common ingestion path.

### Design

* OVHcloud remains an acquisition adapter only; parsing, normalization, Sailor resolution, Activity creation, Session matching, consent, Personal TackBar, Admin ingestion semantics and Viewer behavior remain provider-independent.
* Gmail remains available in the codebase for compatibility/rollback but is no longer the production ingestion path.
* Production ingestion no longer depends on Gmail OAuth refresh-token renewal.
* Remote IMAP `Seen`/`Unread` flags are not TackBar processing state; ingestion history remains the source of truth.
* Sender identity continues to use the outer message sender; forwarded-message sender reconstruction is not introduced.
* Supported input formats remain Vakaros CSV/CSV.GZ.
* Automatic polling, outbound email, `info@tackbar.eu`, new track formats, consent redesign, Admin redesign and Viewer changes remain outside v0.6.1.

### Validated

Focused implementation validation passed 80 backend tests together with Python compile and `git diff --check`, with no new Python dependencies.

The production cutover was manually validated with a real message received by `share@tackbar.eu` and processed through the existing TackBar flow:

`real email → share@tackbar.eu → OVH IMAP adapter → InboundEmail → ingestion → Sailor → Activity → Session → Viewer`

Production was configured with OVH runtime credentials outside the repository, the backend health check passed after restart, and the small pilot runtime dataset was intentionally reset and rebuilt from a clean baseline.

Manual production validation is recorded as `PASS` in `docs/v0.6.1-manual-validation.md`.

---

## v0.6.1 Mahon — Ingesta de buzón OVH

### Español

TackBar v0.6.1 sustituye Gmail como buzón operativo de producción por `share@tackbar.eu` en OVHcloud Zimbra, manteniendo el pipeline de ingesta independiente del proveedor y las semánticas de producto existentes.

### Añadido

* Adquisición desde OVHcloud Zimbra mediante IMAP/TLS en `imap.mail.ovh.net:993`.
* Selección del proveedor de buzón mediante configuración runtime con `TACKBAR_MAILBOX_PROVIDER`.
* Configuración runtime del host, puerto, usuario y contraseña del buzón OVH, manteniendo las credenciales fuera del repositorio.
* Adapter OVH que convierte los mensajes reales del buzón en el `InboundEmail` existente.
* Identidad estable de mensaje OVH basada en `UIDVALIDITY + UID` bajo una clave de proveedor diferenciada.
* Cobertura de regresión focalizada para adapter OVH, selección de proveedor, identidad/deduplicación de mensaje y pipeline común de ingesta.

### Diseño

* OVHcloud es únicamente un adapter de adquisición; parsing, normalización, resolución de Sailor, creación de Activity, Session matching, consentimiento, Personal TackBar, semánticas Admin y Viewer permanecen independientes del proveedor.
* Gmail permanece en el código para compatibilidad/rollback, pero deja de ser el camino operativo de producción.
* La ingesta de producción deja de depender de la renovación de refresh tokens OAuth de Gmail.
* Los flags IMAP `Seen`/`Unread` no son estado TackBar; el historial de ingesta sigue siendo la fuente de verdad.
* La identidad del Sailor sigue usando el remitente exterior del mensaje; no se reconstruye el remitente original de forwards.
* Los formatos soportados siguen siendo Vakaros CSV/CSV.GZ.
* Polling automático, email saliente, `info@tackbar.eu`, nuevos formatos, rediseño del consentimiento, Admin o Viewer quedan fuera de v0.6.1.

### Validado

La validación focalizada de implementación superó 80 tests backend, además de compile de Python y `git diff --check`, sin añadir dependencias Python.

El cutover de producción se validó manualmente con un mensaje real recibido por `share@tackbar.eu` y procesado mediante el flujo TackBar existente:

`correo real → share@tackbar.eu → adapter IMAP OVH → InboundEmail → ingesta → Sailor → Activity → Session → Viewer`

Producción quedó configurada con credenciales OVH runtime fuera del repositorio, el health check del backend pasó tras el reinicio y el pequeño dataset del piloto se reinició intencionadamente desde una baseline limpia.

La validación manual de producción figura como `PASS` en `docs/v0.6.1-manual-validation.md`.

---

## v0.6.0 Mahon — Pilot Operations

### English

TackBar v0.6.0 Mahon consolidates the complete v0.6 work developed after v0.5.1 into the smallest coherent operational build for the Mahon pilot, focused on Personal TackBar access, practical Admin ingestion maintenance, visual-brand consolidation and release hardening.

### Added

* Personal TackBar / My Sessions provides ACTIVE Sailors with a stable, non-guessable personal capability URL and read-only Session participation history derived through `Sailor → Activity → Session`.
* Admin can inspect, copy, regenerate and revoke personal Sailor capability access without changing consent state.
* Admin Ingestions now have a separate administrative disposition (`active` / `discarded`) alongside technical processing status (`processed` / `failed`).
* Semantic `Discard` / `Restore` operations preserve ingestion history, deduplication knowledge, originals, Activities, Session membership, consent and capabilities.
* Admin Ingestions can be filtered independently by technical status and administrative disposition.
* The Session Viewer now includes the standard MapLibre navigation/compass control for manual rotation and north reset.

### Improved

* Admin Sessions are ordered deterministically by real sailing start time, newest sailing first.
* Admin Ingestion cards now prioritize the real sailing date/time and duration, keep operational metadata secondary and present the processing result explicitly through Sailor email, Activity and Session references.
* The Session Viewer uses the quieter OpenFreeMap Positron basemap while preserving existing functional track colors and Viewer semantics.
* TackBar application surfaces progressively adopt the canonical TackBar visual identity, official logo family and shared core palette from `tackbar-web`.
* Session capability generation now rejects collisions with existing personal Sailor capability tokens as well as existing Session tokens.
* Admin ingestion API regression coverage now includes default and combined filters plus Reprocess, Discard and Restore mutations.
* Public ingestion test data is aligned with the v0.6 `disposition` field so regression execution no longer mutates the versioned fixture in place.

### Design

* Gmail remains the current mailbox provider and email remains the track-sharing channel for v0.6.0.
* Existing Activity identity, Session matching, consent lifecycle, ACTIVE-only shared visibility, Session capability/lifetime semantics, persistence and Viewer analytics/replay remain unchanged.
* `Discard` is an administrative classification, not deletion: it does not roll back Activity or Session domain results.
* `Restore` changes only administrative disposition and does not reprocess automatically.
* Reprocess continues to operate on the preserved original and remains an explicit technical recovery/reprocessing action.
* Personal access reuses the existing collaborative Session Viewer and does not introduce a standalone Activity Viewer or a second personal Viewer.
* TackBar-owned public source code transitions to Mozilla Public License 2.0; historical releases remain under their original license grants.
* Multi-provider mailbox ingestion, broad Session-maintenance redesign and GPX/VKX/FIT ingestion remain outside v0.6.0 scope.

### Validated

The Mahon release was manually validated end-to-end with real sailing data, real Gmail ingestion and persistent runtime data, including:

`Gmail track → Admin mailbox review → Ingestion → Activity → Session → Sailor/consent → Personal TackBar → shared Session Viewer`

Manual release validation is recorded as `PASS` in `docs/v0.6.0-manual-test.md`, covering Admin Sessions, Ingestions, deduplication, Sailor/consent, Personal TackBar, Session Viewer, real Gmail flow and persistence across restart.

Automated release validation confirmed:

* backend regression suite passes 210 tests;
* frontend regression suite passes 129 tests across 14 test files;
* TypeScript typecheck passes;
* production frontend build passes;
* backend `compileall` passes;
* `git diff --check` passes.

---

## v0.6.0 Mahon — Pilot Operations

### Español

TackBar v0.6.0 Mahon consolida todo el trabajo v0.6 desarrollado después de v0.5.1 en la build operativa mínima y coherente para el piloto de Mahon, centrada en Personal TackBar, mantenimiento práctico de ingestas en Admin, consolidación visual de marca y hardening de release.

### Añadido

* Personal TackBar / My Sessions ofrece a los Sailors `ACTIVE` una capability URL personal estable y no adivinable, con historial de participación en Sessions de solo lectura derivado mediante `Sailor → Activity → Session`.
* Admin puede inspeccionar, copiar, regenerar y revocar la capability personal de un Sailor sin cambiar su estado de consentimiento.
* Admin Ingestions incorpora una disposición administrativa separada (`active` / `discarded`) junto al estado técnico de procesamiento (`processed` / `failed`).
* Las operaciones semánticas `Discard` / `Restore` preservan historial de ingesta, conocimiento de deduplicación, originales, Activities, membresía de Session, consentimiento y capabilities.
* Admin Ingestions permite filtrar de forma independiente por estado técnico y disposición administrativa.
* El Session Viewer incorpora el control estándar de navegación/brújula de MapLibre para rotación manual y vuelta al norte.

### Mejorado

* Admin Sessions se ordena de forma determinista por hora real de inicio de navegación, más reciente primero.
* Las cards de Admin Ingestion priorizan ahora la fecha/hora real de navegación y la duración, mantienen la metadata operativa en segundo plano y muestran explícitamente el resultado del procesamiento mediante email del Sailor, Activity y Session.
* El Session Viewer utiliza el basemap OpenFreeMap Positron, más neutro, preservando los colores funcionales actuales de los tracks y las semánticas del Viewer.
* Las superficies de la aplicación adoptan progresivamente la identidad visual canónica de TackBar, la familia oficial de logos y la paleta principal compartida con `tackbar-web`.
* La generación de capability de Session evita ahora colisiones tanto con capabilities personales existentes como con otros tokens de Session.
* La cobertura de regresión de la API Admin de ingestas incluye filtros por defecto y combinados, además de las mutaciones Reprocess, Discard y Restore.
* Los datos públicos de prueba de ingesta quedan alineados con el campo v0.6 `disposition`, evitando que la regresión modifique el fixture versionado durante su ejecución.

### Diseño

* Gmail sigue siendo el proveedor de buzón actual y el email continúa siendo el canal de envío de tracks en v0.6.0.
* Se mantienen sin cambios la identidad de Activity, Session matching, ciclo de consentimiento, visibilidad compartida exclusiva para `ACTIVE`, semánticas de capability/vigencia de Session, persistencia y analytics/replay del Viewer.
* `Discard` es una clasificación administrativa y no un borrado: no revierte los resultados de dominio Activity o Session.
* `Restore` cambia únicamente la disposición administrativa y no reprocesa automáticamente.
* Reprocess continúa operando sobre el original preservado y sigue siendo una acción técnica explícita de recuperación/reprocesamiento.
* El acceso personal reutiliza el Session Viewer colaborativo existente y no introduce un Activity Viewer independiente ni un segundo Viewer personal.
* El código fuente público propiedad de TackBar pasa a Mozilla Public License 2.0; las releases históricas conservan las licencias bajo las que fueron publicadas.
* La ingesta multi-proveedor, el rediseño amplio del mantenimiento de Sessions y la ingesta GPX/VKX/FIT permanecen fuera del alcance de v0.6.0.

### Validado

La release Mahon fue validada manualmente end-to-end con datos reales de navegación, ingesta Gmail real y persistencia runtime real, incluyendo:

`Track Gmail → revisión de buzón Admin → Ingestion → Activity → Session → Sailor/consent → Personal TackBar → Session Viewer compartido`

La validación manual de release figura como `PASS` en `docs/v0.6.0-manual-test.md` y cubre Admin Sessions, Ingestions, deduplicación, Sailor/consent, Personal TackBar, Session Viewer, flujo Gmail real y persistencia tras reinicio.

La validación automatizada confirmó:

* la suite de regresión backend supera 210 tests;
* la suite de regresión frontend supera 129 tests distribuidos en 14 archivos de test;
* el typecheck de TypeScript finaliza correctamente;
* el build frontend de producción finaliza correctamente;
* `compileall` del backend finaliza correctamente;
* `git diff --check` finaliza correctamente.

---

## v0.5.1 — Pilot Fix & Usability

### English

TackBar v0.5.1 is a small Pilot Fix & Usability release focused on improving the Admin experience when operating real sailing data, while preserving the validated v0.5.0 Real Sailing Pilot behavior.

### Improved

* Admin Sessions now expose real sailing intervals derived from Activity timestamps, ACTIVE Sailors represented in the Session and consent coverage by unique Sailor.
* Admin Sailors now expose Activity count, unique Session count, most recent sailing context and Session participation history.
* Admin Ingestions now expose the associated Activity sailing interval and sample count, clearly separating email reception time from actual track time.
* Existing Activity counts, capability state, expiration and operational Admin context remain available alongside the new derived information.

### Design

* All new Admin information is derived from existing persisted Sailor, Activity and Session data.
* No new domain persistence concepts were introduced for these summaries.
* Existing Activity identity, deduplication, Session matching, Session membership, consent lifecycle, ACTIVE-only shared visibility, capability authorization, Session expiration/renewal, Gmail ingestion, reprocessing, persistence, Session Viewer, Analysis Window, replay and metrics remain unchanged.

### Validated

Validation confirmed:

* backend regression suite passes 181 tests;
* frontend regression suite passes 107 tests;
* TypeScript typecheck passes;
* production build passes;
* backend `compileall` passes;
* `git diff --check` passes.

---

## v0.5.1 — Correcciones y usabilidad del piloto

### Español

TackBar v0.5.1 es una release menor de correcciones y usabilidad del piloto centrada en mejorar la experiencia Admin al operar datos reales de navegación, manteniendo intacto el comportamiento validado de v0.5.0 Real Sailing Pilot.

### Mejorado

* Admin Sessions muestra ahora el intervalo real de navegación derivado de las Activities, los Sailors `ACTIVE` representados en la Session y la cobertura de consentimiento por Sailor único.
* Admin Sailors muestra ahora el número de Activities, el número de Sessions únicas, el contexto de navegación más reciente y el historial de participación en Sessions.
* Admin Ingestions muestra ahora el intervalo de navegación de la Activity asociada y su número de muestras, diferenciando claramente la recepción del correo del tiempo real del track.
* Los conteos existentes de Activities, el estado de capability, la expiración y el resto del contexto operativo Admin se mantienen junto con la nueva información derivada.

### Diseño

* Toda la nueva información Admin se deriva de los datos ya persistidos de Sailor, Activity y Session.
* No se introdujeron nuevos conceptos de persistencia de dominio para estos resúmenes.
* Se mantienen sin cambios la identidad de Activity, deduplicación, Session matching, membresía de Session, ciclo de consentimiento, visibilidad compartida exclusiva para `ACTIVE`, autorización mediante capability, expiración/renovación de Session, ingesta Gmail, reproceso, persistencia, Session Viewer, Analysis Window, replay y métricas.

### Validado

La validación confirmó:

* la suite de regresión backend supera 181 tests;
* la suite de regresión frontend supera 107 tests;
* el typecheck de TypeScript finaliza correctamente;
* el build de producción finaliza correctamente;
* `compileall` del backend finaliza correctamente;
* `git diff --check` finaliza correctamente.

---

## v0.5.0 — Real Sailing Pilot

### English

TackBar v0.5.0 extends the collaborative debrief baseline with the operational capabilities required to run a controlled pilot with real sailors, real Gmail track submissions, explicit consent and capability-based shared Session access.

### Added

* Consent-aware Sailor lifecycle with `PENDING`, `ACTIVE` and `REVOKED` states plus structured consent-event history.
* Administrative consent operations for marking a consent request as sent, confirming consent after explicit email acceptance, recording withdrawal/decline and starting a new consent cycle.
* Protected `/admin` operational interface using a dedicated TackBar Admin credential kept separate from shared Session access.
* Admin views for Sailors, Sessions and ingestion records.
* Capability-based shared Session access using non-guessable tokens independent from internal Session IDs.
* ACTIVE-only shared Activity visibility enforced by the backend.
* Session lifetime management with `created_at`, initial 60-day `expires_at`, explicit renewal, capability regeneration and capability revocation.
* Persistent ingestion records containing Gmail/provider metadata, attachment identity, processing status, attempt information, safe error context and resulting Activity/Session references.
* Preservation of original received attachments under the private TackBar runtime data root.
* Idempotent reprocessing of known ingestions from preserved originals without requiring Gmail access.
* Admin-triggered Gmail mailbox review reusing the provider-independent ingestion pipeline.
* Gmail mailbox pagination and support for processing multiple independent Vakaros track messages during one review.
* Ingestion history isolated from legacy development/runtime paths so a clean private runtime remains clean until real ingestion occurs.
* Admin ingestion presentation showing the Gmail `received_at` timestamp separately from processing `last_attempt_at`.
* Admin ingestion ordering by email reception time, newest first, so reprocessing an old track does not make it appear as a newly received message.
* Local pilot startup and preflight tooling for backend, frontend, runtime configuration and Gmail readiness.

### Design

* Consent controls shared visibility, not technical ingestion or Session matching: valid Activities may be ingested and associated with Sessions while their Sailor is `PENDING` or `REVOKED`.
* Only Activities whose Sailor is currently `ACTIVE` are exposed through shared Session APIs.
* `REVOKED` is not permanent exclusion: a new participation cycle returns the Sailor to `PENDING` until consent is explicitly confirmed again.
* The v0.5 consent flow remains deliberately human-operated: the administrator sends the invitation/request through Gmail, reviews the explicit reply and confirms consent in TackBar Admin.
* Gmail `unread` state is not used as TackBar processing state; ingestion identity and processing history are maintained internally.
* Gmail remains an adapter and does not define downstream Activity, Session or Viewer semantics.
* Shared Session authorization is based on possession of a high-entropy capability URL; Sailor login is not required for the PoC.
* Session expiration governs shared access only. Activities, tracks and technical Session membership remain persisted after expiration.
* Renewal replaces `expires_at` using the current UTC time plus the selected duration and does not implicitly regenerate, un-revoke or create a capability.
* Admin operations use backend services/repositories rather than direct frontend access to JSON persistence.
* Private pilot data remains outside the repository through `TACKBAR_DATA_DIR`.
* Existing v0.4 Activity identity, deduplication, Session matching, Viewer behavior, Analysis Window, replay and metrics remain unchanged.

### Validated

The Real Sailing Pilot workflow was validated end-to-end using real Gmail messages and real TackBar runtime persistence:

`Gmail track → Admin mailbox review → Ingestion → Activity → Session → Sailor PENDING → consent request → explicit acceptance → Admin confirmation → Sailor ACTIVE → capability URL → shared Session Viewer`

Validation confirmed:

* multiple valid Gmail/Vakaros track messages can be discovered and processed in one mailbox review;
* Gmail read/unread state does not affect whether an unprocessed track is ingested;
* processed messages are tracked by TackBar independently from Gmail state;
* invalid sailing files are retained and reported as failed ingestions without creating invalid Activities;
* preserved originals are available for diagnosis and reprocessing;
* reprocessing remains idempotent with respect to Activity and Session creation;
* real ingestions create Activities and resolve Sessions through the existing Session-matching implementation;
* newly discovered Sailors remain non-shareable until explicit consent is confirmed;
* confirming consent immediately enables the Sailor's existing matched Activities for shared visibility;
* shared Session access exposes only Activities belonging to `ACTIVE` Sailors;
* Session capability access works through the public `/s/:token` route;
* the persisted Session Viewer remains compatible with the consent-filtered shared API flow;
* local Gmail OAuth recovery and non-interactive mailbox operation were validated;
* backend regression suite passes 181 tests;
* frontend regression suite passes 107 tests, together with typecheck and production build;
* backend `compileall` and `git diff --check` pass.

### Next

The next stage will focus on **Pilot Deployment & Communication**:

* deploy the TackBar pilot runtime on an EU-hosted VPS;
* expose the frontend and FastAPI backend through a public domain with HTTPS;
* keep private runtime data and secrets outside the repository;
* validate backup and restore for pilot data;
* prepare simple operational and communication material for real pilot participants;
* keep v0.5 product behavior stable while gathering feedback from real usage.

---

## v0.5.0 — Piloto real de vela

### Español

TackBar v0.5.0 amplía la baseline de debriefing colaborativo con las capacidades operativas necesarias para ejecutar un piloto controlado con regatistas reales, envío real de tracks mediante Gmail, consentimiento explícito y acceso compartido a Sessions mediante capability URL.

### Añadido

* Ciclo de consentimiento de Sailor con estados `PENDING`, `ACTIVE` y `REVOKED`, junto con historial estructurado de eventos de consentimiento.
* Operaciones administrativas para marcar una solicitud de consentimiento como enviada, confirmar consentimiento después de una aceptación explícita por email, registrar retirada/rechazo e iniciar un nuevo ciclo de consentimiento.
* Interfaz operativa `/admin` protegida mediante una credencial Admin específica de TackBar y separada del acceso compartido a Sessions.
* Vistas Admin para Sailors, Sessions y registros de ingesta.
* Acceso compartido a Sessions mediante capability tokens no adivinables e independientes de los Session IDs internos.
* Visibilidad compartida exclusivamente para Activities de Sailors `ACTIVE`, aplicada en backend.
* Gestión de vigencia de Session mediante `created_at`, `expires_at` inicial de 60 días, renovación explícita, regeneración y revocación de capability.
* Registros persistentes de ingesta con metadata de Gmail/proveedor, identidad del adjunto, estado de proceso, intentos, contexto seguro de error y referencias a Activity/Session resultantes.
* Conservación del adjunto original recibido dentro del runtime privado de TackBar.
* Reproceso idempotente de ingestas conocidas a partir del original preservado, sin depender de Gmail.
* Revisión manual del buzón Gmail desde Admin reutilizando el pipeline de ingesta independiente del proveedor.
* Paginación del buzón Gmail y soporte para procesar múltiples mensajes Vakaros independientes en una misma revisión.
* Aislamiento del historial de ingesta respecto a rutas legacy/de desarrollo, de forma que un runtime privado limpio permanece limpio hasta que se produzca una ingesta real.
* Presentación en Admin de la fecha `received_at` del correo Gmail separada de `last_attempt_at`.
* Orden de las ingestas por fecha de recepción del correo, de más reciente a más antiguo, evitando que un reproceso convierta visualmente un correo antiguo en uno reciente.
* Herramientas locales de arranque y preflight para backend, frontend, configuración del runtime y preparación de Gmail.

### Diseño

* El consentimiento controla la visibilidad compartida, no la ingesta técnica ni el Session matching: una Activity válida puede procesarse y asociarse a una Session aunque su Sailor esté `PENDING` o `REVOKED`.
* Sólo las Activities cuyo Sailor está actualmente `ACTIVE` se exponen mediante las APIs compartidas.
* `REVOKED` no implica exclusión permanente: un nuevo ciclo de participación devuelve al Sailor a `PENDING` hasta que el consentimiento vuelva a confirmarse explícitamente.
* El flujo de consentimiento de v0.5 se mantiene deliberadamente asistido por administrador: el Admin envía la solicitud por Gmail, revisa la respuesta explícita y confirma el consentimiento en TackBar.
* El estado `unread` de Gmail no se utiliza como estado de procesamiento TackBar; la identidad y el historial de ingesta se mantienen internamente.
* Gmail sigue siendo un adapter y no define las semánticas downstream de Activity, Session o Viewer.
* La autorización de una Session compartida se basa en la posesión de una capability URL de alta entropía; la PoC no requiere login de Sailor.
* La expiración de una Session gobierna únicamente el acceso compartido. Activities, tracks y membresía técnica de la Session permanecen persistidos después de la expiración.
* La renovación sustituye `expires_at` usando la hora UTC actual más la duración seleccionada y no regenera, desrevoca ni crea implícitamente una capability.
* Las operaciones Admin utilizan servicios/repositorios backend y no acceso directo del frontend a la persistencia JSON.
* Los datos privados del piloto permanecen fuera del repositorio mediante `TACKBAR_DATA_DIR`.
* Se mantienen sin cambios las semánticas de identidad de Activity, deduplicación, Session matching, Viewer, Analysis Window, replay y métricas validadas en v0.4.

### Validado

El flujo del Real Sailing Pilot fue validado end-to-end utilizando mensajes Gmail reales y persistencia runtime real de TackBar:

`Track Gmail → revisión de buzón Admin → Ingestion → Activity → Session → Sailor PENDING → solicitud de consentimiento → aceptación explícita → confirmación Admin → Sailor ACTIVE → capability URL → Shared Session Viewer`

La validación confirmó:

* múltiples mensajes Gmail/Vakaros válidos pueden descubrirse y procesarse en una misma revisión del buzón;
* el estado leído/no leído de Gmail no afecta a la ingesta de un track todavía no procesado;
* los mensajes procesados son controlados por TackBar de forma independiente al estado de Gmail;
* archivos de navegación inválidos se preservan y registran como ingestas fallidas sin crear Activities inválidas;
* los originales preservados quedan disponibles para diagnóstico y reproceso;
* el reproceso mantiene la idempotencia respecto a la creación de Activities y Sessions;
* las ingestas reales crean Activities y resuelven Sessions usando el Session matching existente;
* los nuevos Sailors permanecen fuera de la visibilidad compartida hasta que se confirma explícitamente el consentimiento;
* confirmar el consentimiento hace inmediatamente compartibles las Activities existentes y ya asociadas a Sessions;
* el acceso compartido sólo expone Activities pertenecientes a Sailors `ACTIVE`;
* el acceso mediante capability funciona a través de la ruta pública `/s/:token`;
* el Session Viewer persistido continúa funcionando sobre el flujo de API compartida filtrado por consentimiento;
* se validó la recuperación de OAuth Gmail y la posterior operación no interactiva del buzón;
* la suite de regresión backend supera 181 tests;
* la suite de regresión frontend supera 107 tests, junto con typecheck y build de producción;
* `compileall` del backend y `git diff --check` finalizan correctamente.

### Siguiente

La siguiente etapa se centrará en **Pilot Deployment & Communication**:

* desplegar el runtime del piloto TackBar en un VPS alojado en la UE;
* publicar frontend y backend FastAPI mediante dominio público y HTTPS;
* mantener los datos privados y secretos del runtime fuera del repositorio;
* validar backup y restore de los datos del piloto;
* preparar material operativo y de comunicación sencillo para los participantes reales;
* mantener estable el comportamiento de producto de v0.5 mientras se obtiene feedback de uso real.

---

## v0.4.0 — Collaborative Sailing Debrief

### English

TackBar v0.4.0 connects the mobile-first Session Viewer to Sessions, Activities and canonical tracks actually persisted by the backend, completing the first end-to-end proof of concept for collaborative post-sailing debriefing.

### Added

* Separate `Sailor` and `Boat` runtime domain concepts, with each Activity linked to its Sailor and optionally to the Boat used for that sailing.
* Read-only FastAPI endpoints for recent Sessions, Session detail and complete canonical Activity tracks.
* Frontend Session and track loading through the backend API, removing runtime Session/track fixture dependencies.
* Fixed map replay telemetry showing shared GPS time plus instantaneous SOG, COG and HEEL for the selected Activities.
* Refined Analysis Window summary with Distance, Avg SOG, Max SOG, Dominant COG, signed Avg HEEL and signed Avg TRIM.
* HEEL and TRIM time-series charts alongside the existing SOG and COG charts.
* Horizontal `0°` reference for signed HEEL and TRIM charts.
* Compact temporal Replay controls with shared scrubber and selectable x1, x2, x5 and x10 playback speeds.

### Design

* The frontend consumes backend APIs only and remains isolated from JSON persistence, canonical track files and `TACKBAR_DATA_DIR`.
* Sailor identity is separated from Boat context; email remains an external ingestion identity rather than the permanent domain identifier.
* Primary and Comparison Activities continue to share one absolute GPS/UTC Analysis Window and one synchronized `playbackTime`.
* The map provides fixed instantaneous navigation context while the metric selector independently controls the analytical time-series chart.
* Replay is intentionally limited to temporal navigation: play/pause, shared GPS time, scrubber and playback speed.
* HEEL and TRIM preserve the sign of canonical sensor values without assigning unvalidated port/starboard or bow-up/bow-down semantics.
* Rendering optimizations remain presentation-only; metrics use the complete valid normalized sample population inside the current Analysis Window.
* Collaborative debriefing means sailors reviewing and discussing the same Session Viewer together around a phone or tablet; built-in chat or real-time multi-user collaboration is not required.

### Validated

The complete persisted-data workflow was validated using the public sanitized TEST Session:

`Session persistence → FastAPI → Recent Sessions → Session Viewer → Primary / Comparison → Analysis Window → Map → Replay → Summary → SOG / COG / HEEL / TRIM`

Validation confirmed:

* complete canonical tracks are retrieved through the backend API;
* one or two Activities can be compared over their shared GPS/UTC interval;
* map positions and telemetry remain synchronized through one `playbackTime`;
* Analysis Window changes propagate consistently to map tracks, replay, summary metrics and charts;
* SOG, COG, HEEL and TRIM charts work with one or two Activities;
* circular COG presentation remains protected across the `0°/360°` boundary;
* missing sensor values remain unavailable rather than being invented;
* mobile phone and larger/tablet layouts support the complete debrief workflow;
* backend regression suite passes 116 tests;
* frontend regression suite passes 88 tests, together with typecheck and production build.

### Next

`v0.5.0` will focus on the Real Sailing Pilot: validating TackBar with real sailors and sailing sessions, including the operational access/privacy workflow and further product feedback before expanding analytics or integrations.

---

## v0.4.0 — Debriefing colaborativo de vela

### Español

TackBar v0.4.0 conecta el Session Viewer mobile-first con Sessions, Activities y tracks canónicos realmente persistidos por el backend, completando la primera prueba de concepto end-to-end para el debriefing colaborativo después de navegar.

### Añadido

* Conceptos de dominio runtime `Sailor` y `Boat` separados, con cada Activity vinculada a su Sailor y opcionalmente al Boat utilizado en esa navegación.
* Endpoints FastAPI de solo lectura para Sessions recientes, detalle de Session y tracks canónicos completos de cada Activity.
* Carga de Sessions y tracks desde el frontend mediante la API backend, eliminando la dependencia runtime de fixtures de Sessions/tracks.
* Telemetría fija de replay en el mapa con tiempo GPS compartido y SOG, COG y HEEL instantáneos para las Activities seleccionadas.
* Resumen de Analysis Window refinado con Distance, Avg SOG, Max SOG, Dominant COG y promedios positivos/negativos de HEEL y TRIM.
* Gráficos temporales de HEEL y TRIM junto con los gráficos existentes de SOG y COG.
* Referencia horizontal de `0°` en los gráficos con signo de HEEL y TRIM.
* Controles de Replay temporales y compactos con scrubber compartido y velocidades x1, x2, x5 y x10 seleccionables.

### Diseño

* El frontend consume únicamente APIs backend y permanece aislado de la persistencia JSON, los archivos de tracks canónicos y `TACKBAR_DATA_DIR`.
* La identidad de Sailor queda separada del contexto Boat; el email continúa siendo una identidad externa de ingesta y no el identificador permanente del dominio.
* Las Activities Primary y Comparison continúan compartiendo una única Analysis Window GPS/UTC absoluta y un único `playbackTime` sincronizado.
* El mapa proporciona contexto de navegación instantáneo fijo, mientras que el selector de métricas controla independientemente el gráfico temporal analítico.
* Replay queda deliberadamente limitado a navegación temporal: play/pause, tiempo GPS compartido, scrubber y velocidad de reproducción.
* HEEL y TRIM conservan el signo de los valores canónicos del sensor sin asignar semánticas no validadas de babor/estribor ni proa arriba/proa abajo.
* Las optimizaciones de renderizado permanecen exclusivamente en la presentación; las métricas utilizan el conjunto completo de muestras normalizadas válidas dentro de la Analysis Window actual.
* El debriefing colaborativo consiste en que los regatistas revisen y discutan juntos la misma Session Viewer alrededor de un móvil o tablet; no requiere chat integrado ni colaboración multiusuario en tiempo real.

### Validado

El flujo completo con datos persistidos fue validado utilizando la Session TEST pública y sanitizada:

`Persistencia de Session → FastAPI → Sessions recientes → Session Viewer → Primary / Comparison → Analysis Window → Mapa → Replay → Resumen → SOG / COG / HEEL / TRIM`

La validación confirmó:

* recuperación de los tracks canónicos completos mediante la API backend;
* comparación de una o dos Activities sobre su intervalo GPS/UTC compartido;
* sincronización de posiciones y telemetría del mapa mediante un único `playbackTime`;
* propagación consistente de cambios de Analysis Window al mapa, replay, métricas resumen y gráficos;
* funcionamiento de los gráficos SOG, COG, HEEL y TRIM con una o dos Activities;
* preservación de la representación circular de COG en el límite `0°/360°`;
* conservación de los valores de sensor ausentes como no disponibles, sin inventarlos;
* funcionamiento del flujo completo de debriefing en móvil y en pantallas tablet/mayores;
* suite de regresión backend con 116 tests superados;
* suite de regresión frontend con 88 tests superados, además de typecheck y build de producción.

### Siguiente

`v0.5.0` se centrará en el Real Sailing Pilot: validar TackBar con regatistas y sesiones reales, incluyendo el flujo operativo de acceso/privacidad y nuevo feedback de producto antes de ampliar la analítica o las integraciones.

---

## v0.3.1 — Session Viewer Stabilization

### English

Stabilization release focused on temporal interaction, replay consistency and the separation between public test data and private pilot data.

### Added

* Shared dual-handle Analysis Window control for selecting the active temporal interval.
* Dedicated replay scrubber directly associated with the selected Analysis Window.
* Public sanitized TEST dataset using the same persistence structure as private runtime data.
* Configurable private runtime storage through `TACKBAR_DATA_DIR`.

### Design

* Analysis Window and Replay now have clearly separated responsibilities: the Analysis Window defines the interval to analyze, while `playbackTime` provides fine-grained navigation inside that interval.
* Replay position, map markers, charts and current metric values are constrained to the selected Analysis Window.
* Primary and Comparison Activities continue to share one absolute GPS/UTC Analysis Window and one synchronized `playbackTime`.
* SOG and COG remain the enabled time-series/replay metrics; HEEL and TRIM remain available as summary metrics and are deferred for time-series visualization.
* Public repository data is limited to intentionally publishable TEST/demo data. Real participant, ingestion and sailing data is stored outside the repository in private runtime storage.
* TEST and private runtime environments share the same persistence model and application logic; only the configured data root changes.

### Validated

The Session Viewer was validated with the public two-Activity TEST dataset, including:

`Analysis Window → Map → Replay → SOG / COG → Summary`

Validation confirmed:

* synchronized Primary and Comparison replay inside the selected Analysis Window;
* fine-grained replay navigation over long Activities;
* Analysis Window filtering across map, charts and summary metrics;
* consistent SOG/COG replay presentation;
* Avg SOG presentation in `kt`;
* public TEST data separated from private runtime data.

### Next

The next development stage will introduce the read-only backend Session Viewer API and replace direct frontend fixtures with backend-provided Sessions, Activities and tracks.

---

## v0.3.1 — Estabilización del Session Viewer

### Español

Versión de estabilización centrada en la interacción temporal, la consistencia del replay y la separación entre datos públicos de prueba y datos privados del piloto.

### Añadido

* Control compartido de doble handle para seleccionar el intervalo activo de Analysis Window.
* Control de replay independiente para navegación temporal precisa dentro de la Analysis Window seleccionada.
* Dataset TEST público y sanitizado con la misma estructura de persistencia que los datos privados.
* Almacenamiento runtime privado configurable mediante `TACKBAR_DATA_DIR`.

### Diseño

* Analysis Window y Replay tienen responsabilidades claramente separadas: Analysis Window define el intervalo a analizar y `playbackTime` permite navegación precisa dentro de ese intervalo.
* La posición de replay, los marcadores del mapa, los gráficos y los valores de la métrica actual quedan limitados a la Analysis Window seleccionada.
* Las Actividades Primary y Comparison continúan compartiendo una única Analysis Window GPS/UTC absoluta y un único `playbackTime` sincronizado.
* SOG y COG siguen siendo las métricas habilitadas para series temporales/replay; HEEL y TRIM permanecen disponibles como métricas resumen y se difiere su visualización temporal.
* El repositorio público contiene únicamente datos TEST/demo intencionadamente publicables. Los datos reales de participantes, ingesta y navegación se almacenan fuera del repositorio en almacenamiento runtime privado.
* TEST y runtime privado utilizan el mismo modelo de persistencia y la misma lógica de aplicación; únicamente cambia la raíz de datos configurada.

### Validado

El Session Viewer fue validado con el dataset TEST público de dos Actividades, incluyendo:

`Analysis Window → Mapa → Replay → SOG / COG → Resumen`

La validación confirmó:

* replay sincronizado de Primary y Comparison dentro de la Analysis Window seleccionada;
* navegación temporal precisa sobre Actividades largas;
* filtrado por Analysis Window en mapa, gráficos y métricas resumen;
* presentación consistente de SOG/COG durante el replay;
* presentación de Avg SOG en `kt`;
* separación entre los datos TEST públicos y los datos runtime privados.

### Siguiente

La siguiente etapa introducirá la API backend de solo lectura del Session Viewer y sustituirá los fixtures directos del frontend por Sesiones, Actividades y tracks proporcionados por el backend.

---

## v0.3.0 — Multi-Track Viewer

### English

First functional proof of concept of the mobile-first Session Viewer for visual sailing debriefing and synchronized Activity comparison.

### Added

* Canonical normalized track persistence with immutable original files, replaceable normalized tracks and offline Activity reprocessing.
* Mobile-first Session Viewer with Primary Activity and optional Comparison Activity.
* Complete real-track visualization with MapLibre and automatic fitting to the selected track interval.
* Ephemeral shared Analysis Window using absolute GPS/UTC time.
* Synchronized replay with a single playback clock and x1, x2, x5 and x10 speeds.
* Summary metrics for the selected Analysis Window: Distance, Avg SOG, Dominant COG, Avg HEEL and Avg TRIM.
* SOG and COG time-series charts synchronized with replay.
* Two-Activity visual comparison with shared Analysis Window, synchronized boat positions, map tracks, charts and summary metrics.
* Support for uncompressed Vakaros `.csv` attachments in addition to `.csv.gz`.

### Design

* Activity remains the identity of each received track; Session groups compatible Activities without merging them.
* Primary and Comparison Activities share one absolute GPS/UTC Analysis Window and one `playbackTime`.
* Two-Activity synchronization is timestamp-based and does not depend on sample index or sampling frequency.
* COG summary calculations preserve circular 0°/360° semantics.
* Frontend fixtures are intentionally used to validate the complete viewer experience before introducing the backend read API.

### Validated

Real sailing data was used to validate the complete Session Viewer flow:

`Session → Activities → Analysis Window → Map → Replay → Summary → SOG / COG`

The viewer supports one or two Activities over the same temporal window, with synchronized tracks, boat positions, metrics and charts.

### Next

The next development stage will replace frontend development fixtures with a narrow read-only backend API for Sessions, Activities and normalized tracks.

---

## v0.3.0 — Visor Multi-Track

### Español

Primera prueba de concepto funcional del Session Viewer mobile-first para debriefing visual y comparación sincronizada de Actividades de navegación.

### Añadido

* Persistencia canónica de tracks normalizados con originales inmutables, tracks normalizados reemplazables y reprocesamiento offline de Actividades.
* Session Viewer mobile-first con Actividad principal y Actividad de comparación opcional.
* Visualización de tracks reales completos con MapLibre y ajuste automático al intervalo seleccionado.
* Analysis Window compartida y efímera basada en tiempo absoluto GPS/UTC.
* Replay sincronizado con un único reloj y velocidades x1, x2, x5 y x10.
* Métricas resumen para la Analysis Window seleccionada: distancia, SOG promedio, COG dominante, HEEL promedio y TRIM promedio.
* Gráficos temporales de SOG y COG sincronizados con el replay.
* Comparación visual de dos Actividades con Analysis Window compartida, posiciones sincronizadas, tracks, gráficos y métricas resumen.
* Soporte para adjuntos Vakaros `.csv` sin comprimir además de `.csv.gz`.

### Diseño

* La Actividad mantiene la identidad de cada track recibido; la Sesión agrupa Actividades compatibles sin fusionarlas.
* Las Actividades principal y de comparación comparten una única Analysis Window GPS/UTC y un único `playbackTime`.
* La sincronización de dos Actividades se basa en timestamps y no depende del índice de muestras ni de su frecuencia.
* Los cálculos resumen de COG preservan la semántica circular 0°/360°.
* Los fixtures frontend se utilizan intencionadamente para validar la experiencia completa del visor antes de introducir la API de lectura del backend.

### Validado

Se utilizaron datos reales de navegación para validar el flujo completo del Session Viewer:

`Sesión → Actividades → Analysis Window → Mapa → Replay → Resumen → SOG / COG`

El visor permite trabajar con una o dos Actividades sobre la misma ventana temporal, con tracks, posiciones de barco, métricas y gráficos sincronizados.

### Siguiente

La siguiente etapa sustituirá los fixtures de desarrollo frontend por una API backend de solo lectura para Sesiones, Actividades y tracks normalizados.

---

## v0.2.0 — Automatic Session Detection

### English

Automatic grouping of sailing activities into sessions.

### Added

- Automatic Session creation and matching.
- Temporal matching using sailing activity intervals.
- Geographical matching using GPS track centers.
- Activity spatial summaries including center and bounding box.
- Deterministic and idempotent Session assignment.
- Automatic creation of participants from previously unknown sender emails.
- Persistent provider-independent ingestion history.

### Validated

Multiple real sailing tracks from the same sailing area and time period were automatically grouped into the same Session.

Matching thresholds remain intentionally simple and will be refined with additional real-world sailing data.

---

## v0.2.0 — Detección automática de sesiones

### Español

Agrupación automática de actividades de navegación en sesiones.

### Añadido

- Creación y matching automático de Sesiones.
- Matching temporal mediante intervalos de las actividades.
- Matching geográfico mediante centros GPS de los tracks.
- Resumen espacial de Activities mediante centro y bounding box.
- Asignación de Sesiones determinista e idempotente.
- Creación automática de participantes para nuevos remitentes.
- Historial de ingesta persistente e independiente del proveedor.

### Validado

Varios tracks reales correspondientes a la misma zona y periodo de navegación fueron agrupados automáticamente en una misma Sesión.

Los umbrales de matching se mantienen deliberadamente simples y se ajustarán posteriormente utilizando más datos reales.

---

## v0.1.0 — Email Track Ingestion PoC

### English

First functional proof of concept for automatic sailing-track ingestion.

### Added

* Automatic reception of Vakaros `CSV.GZ` tracks from Gmail.
* OAuth 2.0 read-only Gmail integration.
* Vakaros sailing-track parser and normalized activity model.
* Manual participant and boat configuration for the initial pilot.
* Participant identification using normalized sender email.
* Persistent activity registry with start/end time, GPS positions and track metadata.
* Provider-independent ingestion history.
* Message and activity deduplication.
* Automated tests using real Vakaros activity data.

### Validated

Real end-to-end workflow:

`Vakaros → Email → Gmail → TackBar → Participant → Activity`

The same sailing activity is correctly detected even when received through different email messages.

### Next

`v0.2.0` will focus on automatically grouping activities into sailing sessions using time and GPS proximity.

---

# Historial de cambios

---

## v0.1.0 — PoC de ingesta de tracks por email

### Español

Primera prueba de concepto funcional para la ingesta automática de tracks de navegación.

### Añadido

* Recepción automática de tracks Vakaros `CSV.GZ` desde Gmail.
* Integración OAuth 2.0 con Gmail en modo solo lectura.
* Parser de tracks Vakaros y modelo de actividad normalizado.
* Configuración manual de participantes y barcos para el piloto inicial.
* Identificación del participante mediante email normalizado.
* Registro persistente de actividades con tiempos, posiciones GPS y metadata del track.
* Historial de ingesta independiente del proveedor.
* Deduplicación de mensajes y actividades.
* Tests automatizados utilizando datos reales de Vakaros.

### Validado

Flujo real completo:

`Vakaros → Email → Gmail → TackBar → Participante → Actividad`

La misma navegación se identifica correctamente aunque llegue mediante diferentes mensajes de correo.

### Siguiente

`v0.2.0` se centrará en agrupar automáticamente las actividades en sesiones de navegación utilizando proximidad temporal y GPS.
