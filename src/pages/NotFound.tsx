import { Link } from "react-router";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 text-center px-4">
      <title>Page not found | Utools</title>
      <h1 className="text-8xl font-primary font-bold">404</h1>
      <p className="text-xl text-white/70">This page doesn't exist.</p>
      <Link to="/" className="group bg-dark px-4 py-2 rounded-xl hover:scale-105 active:scale-95 transition ease-in-out duration-150">
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-light-blue via-purple to-pink bg-[length:200%_100%] bg-left group-hover:bg-right transition-[background-position] duration-200 ease-in-out">
          Back to Utools
        </span>
      </Link>
    </main>
  );
}
