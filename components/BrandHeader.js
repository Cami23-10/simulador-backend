// Logo de CortexSim, en dos tamaños: grande y centrado para pantallas de
// bienvenida/login, compacto y alineado a la izquierda para pantallas de
// trabajo (generador, perfil, simulador).
export default function BrandHeader({ compact }) {
  return (
    <div className={"brand-header" + (compact ? " compact" : "")}>
      <img src="/logo-cortexsim.png" alt="CortexSim" className="brand-logo" />
    </div>
  );
}
