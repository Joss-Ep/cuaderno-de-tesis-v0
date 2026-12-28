INSERT INTO ars.services (slug, category, label, title, description, cta, position) VALUES
  ('metodologia', 'proyecto', 'Proyecto', 'Planteamiento y metodología', 'Define qué vas a estudiar, formula tus objetivos y elige un diseño que te permita responder tu pregunta.', 'Cotizar metodología', 10),
  ('instrumentos', 'proyecto', 'Proyecto', 'Instrumentos y piloto', 'Revisa si tus preguntas recogen lo que necesitas medir. Prepara la prueba piloto y analiza sus resultados.', 'Cotizar instrumentos', 20),
  ('estadistica', 'datos', 'Datos', 'Análisis estadístico', 'Revisa tu base, elige las pruebas que correspondan al diseño e interpreta los resultados con SPSS, R o Excel, según el análisis.', 'Cotizar análisis', 30),
  ('resultados', 'datos', 'Resultados', 'Tablas y visualización', 'Organiza los resultados por objetivo y elige las tablas y los gráficos que ayuden a entender cada hallazgo.', 'Cotizar resultados', 40),
  ('revision', 'cierre', 'Revisión', 'Observaciones y formato', 'Revisa los comentarios de tu asesor o jurado y resuelve los cambios de contenido, citas y formato que correspondan.', 'Cotizar revisión', 50),
  ('sustentacion', 'cierre', 'Defensa', 'Preparación de sustentación', 'Prepara tus diapositivas y ensaya cómo explicar el método, los hallazgos y las limitaciones ante el jurado.', 'Cotizar sustentación', 60),
  ('tema_titulo', 'proyecto', 'Título', 'Formulación de tema y título', 'Evalúa si puedes investigar tu idea y convierte el tema en un título que precise qué estudiarás, dónde y con quiénes.', 'Cotizar título', 70),
  ('proyecto_sin_titulo', 'integral', 'Proyecto completo', 'Proyecto completo sin título', 'Si aún no tienes título, te orientamos desde la elección del tema hasta la preparación del marco teórico, el método y el plan de trabajo.', 'Cotizar desde el inicio', 80),
  ('proyecto_con_titulo', 'integral', 'Proyecto completo', 'Proyecto completo con título', 'Con tu título y la guía de tu universidad, trabajamos los objetivos, el marco teórico, el método y los instrumentos.', 'Cotizar con mi título', 90),
  ('informe_final', 'integral', 'Informe final', 'Informe final completo', 'A partir de tu proyecto aprobado y tus datos, revisamos los resultados, la discusión, las conclusiones y los anexos.', 'Cotizar informe final', 100),
  ('integral', 'integral', 'Tesis completa', 'Acompañamiento integral de tesis', 'Planificamos contigo el trabajo por etapas, desde la elección del tema hasta el ensayo de la sustentación.', 'Cotizar acompañamiento integral', 110)
ON CONFLICT (slug) DO NOTHING;
