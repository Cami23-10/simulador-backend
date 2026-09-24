// Pantalla protegida para que la profesora/profesor revise el progreso
// guardado (opt-in, con nombre) de sus estudiantes en una sesión puntual.
// Consume GET /api/sesiones/[codigo]/progreso, que valida que la sesión le
// pertenezca antes de devolver nada.

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import BrandHeader from "../../components/BrandHeader";
import { getSupabaseBrowser } from "../../lib/supabaseClient";

const TIER_LABEL = { optima: "Óptima", "subóptima": "Subóptima", riesgosa: "Riesgosa" };

function ChipTier({ tier }) {
  const clase = "tier-" + tier;
  return (
    <span className={"feedback-panel " + clase} style={{ display: "inline-block", padding: "2px 10px", marginRight: 6, marginBottom: 6 }}>
      <span className="feedback-label" style={{ margin: 0, fontSize: 12 }}>
        {TIER_LABEL[tier] || tier}
      </span>
    </span>
  );
}

function FilaEstudiante({ fila }) {
  const [abierta, setAbierta] = useState(false);
  const esTranscript = fila.respuestas.length > 0 && fila.respuestas[0].role;
  const avance = esTranscript ? fila.respuestas.length + " mensajes" : "Nodo " + (fila.nodo_actual + 1) + " de 4";

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => setAbierta((a) => !a)}>
        <div>
          <p className="patient-name" style={{ margin: 0 }}>
            {fila.nombre_estudiante}
          </p>
          <p className="footnote" style={{ margin: 0, textAlign: "left" }}>
            {avance} · puntaje {fila.puntaje} · última actividad {new Date(fila.actualizado_en).toLocaleString("es-CL")}
          </p>
        </div>
        <span className="footnote" style={{ margin: 0 }}>
          {abierta ? "Ocultar ▲" : "Ver detalle ▼"}
        </span>
      </div>
      {abierta && (
        <div style={{ marginTop: 12 }}>
          {esTranscript
            ? fila.respuestas.map((m, i) => (
                <p key={i} className="section-text" style={{ marginBottom: 6 }}>
                  <strong>{m.role === "user" ? "Estudiante" : "Paciente"}:</strong> {m.text}
                </p>
              ))
            : fila.respuestas.map((r, i) => (
                <p key={i} className="section-text" style={{ marginBottom: 4 }}>
                  Nodo {r.nodeIndex + 1}: <ChipTier tier={r.tier} />
                </p>
              ))}
        </div>
      )}
    </div>
  );
}

export default function ProgresoPorCodigo() {
  const router = useRouter();
  const { codigo } = router.query;
  const [sesionAuth, setSesionAuth] = useState(undefined);
  const [progreso, setProgreso] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setSesionAuth(data.session);
    });
  }, []);

  useEffect(() => {
    if (!sesionAuth || !codigo) return;
    fetch("/api/sesiones/" + encodeURIComponent(codigo) + "/progreso", { headers: { Authorization: "Bearer " + sesionAuth.access_token } })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "No se pudo cargar el progreso");
        setProgreso(data.progreso);
      })
      .catch((err) => setErrorMsg(err.message));
  }, [sesionAuth, codigo]);

  if (sesionAuth === undefined) return null;

  return (
    <div className="wrap">
      <a className="home-link" href="/generador">
        ← Volver al generador
      </a>
      <BrandHeader compact />
      <p className="eyebrow">Módulo profesora/profesor · Sesión {codigo ? String(codigo).toUpperCase() : ""}</p>
      <h1>Progreso de mis estudiantes</h1>
      <p className="subtitle">Solo se muestra a quienes marcaron "guardar mi progreso" y escribieron su nombre.</p>

      {errorMsg && (
        <div className="feedback-panel tier-riesgosa">
          <p className="feedback-label">No se pudo cargar</p>
          <p className="feedback-text">{errorMsg}</p>
        </div>
      )}

      {progreso === null && !errorMsg && <p className="section-text">Cargando...</p>}

      {progreso && progreso.length === 0 && (
        <div className="card">
          <p className="section-text">Todavía nadie ha guardado su progreso en esta sesión.</p>
        </div>
      )}

      {progreso && progreso.map((fila, i) => <FilaEstudiante fila={fila} key={i} />)}
    </div>
  );
}
