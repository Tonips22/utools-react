import { Link } from "react-router";
import { Coffee } from "lucide-react";
import { GitHubIcon } from "@/ui/BrandIcons";

export default function Footer() {
  return (
    <footer className="w-full flex flex-wrap items-center justify-between gap-4 px-8 py-6 text-sm text-white/70 border-t border-white/5">
      <p>
        © Utools{" "}
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-light-blue via-purple to-pink">{new Date().getFullYear()}</span>
      </p>
      <nav className="flex gap-4">
        <Link to="/privacy" className="hover:text-white hover:scale-110 active:scale-95 transition duration-200">Privacy Policy</Link>
        <Link to="/service" className="hover:text-white hover:scale-110 active:scale-95 transition duration-200">Terms of Service</Link>
      </nav>
      <div className="flex items-center gap-4">
        <a href="https://github.com/Tonips22/utools-react" target="_blank" rel="noreferrer" aria-label="GitHub" className="hover:text-white hover:scale-110 active:scale-95 transition duration-200">
          <GitHubIcon />
        </a>
        <a href="https://buymeacoffee.com/tonigt" target="_blank" rel="noreferrer" aria-label="Buy me a coffee" className="hover:text-white hover:scale-110 active:scale-95 transition duration-200">
          <Coffee size={20} />
        </a>
      </div>
    </footer>
  );
}
