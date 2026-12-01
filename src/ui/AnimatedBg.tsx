import "./animated-bg.css";

// Burbujas de color difuminadas (diseño original de la página de login).
export default function AnimatedBg() {
  return (
    <div aria-hidden="true" className="bg-bg w-full h-full absolute top-0 left-0 overflow-hidden filter blur-3xl">
      <div className="bg-bubble" />
      <div className="bg-bubble" />
      <div className="bg-bubble" />
      <div className="bg-bubble" />
    </div>
  );
}
