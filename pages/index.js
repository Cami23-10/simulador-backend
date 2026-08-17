import { useState } from "react";
import { useRouter } from "next/router";
import BrandHeader from "../components/BrandHeader";
import BrandFooter from "../components/BrandFooter";

export default function Home() {
  const router = useRouter();
  const [codigo, setCodigo] = useState("");

  function entrarConCodigo(e) {
    e.preventDefault();
    const c = codigo.trim();
    if (!c) return;
    router.push("/simulador/" + encodeURIComponent(c.toUpperCase()));
  }

  return (
    <div className="wrap">
      <BrandHeader />
      <p className="eyebrow" style={{ textAlign: "center" }}>
        Simulador de casos clínicos
      </p>
      <h1 style={{ textAlign: "center" }}>Bienvenida/o</h1>
      <p className="subtitle" style={{ textAlign: "center" }}>
        Casos clínicos ramificados generados con IA, para carreras de la salud.
      </p>

      <div className="card">
        <p className="section-label first">Soy profesora/profesor</p>
        <p className="section-text" style={{ marginBottom: 12 }}>
          Genera un caso clínico nuevo con IA y activa una sesión en vivo para tu clase.
        </p>
        <a href="/generador">
          <button className="primary-btn" type="button">
            Ir al generador de casos
          </button>
        </a>
      </div>

      <div className="card">
        <p className="section-label first">Soy estudiante</p>
        <p className="section-text" style={{ marginBottom: 12 }}>
          Ingresa el código que dictó tu profesora/profesor en clase. No necesitas cuenta.
        </p>
        <form onSubmit={entrarConCodigo}>
          <div className="field">
            <label htmlFor="codigo">Código de la sesión</label>
            <input
              id="codigo"
              type="text"
              placeholder="Ej: H3K7QX"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              style={{ textTransform: "uppercase" }}
            />
          </div>
          <button className="primary-btn" type="submit">
            Entrar al caso
          </button>
        </form>
      </div>

      <p className="footnote">Contenido generado por IA, siempre revisado clínicamente antes de usarse en clase.</p>
      <BrandFooter />
    </div>
  );
}
