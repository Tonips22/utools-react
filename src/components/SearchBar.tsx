import { useEffect, useRef } from "react";
import { RxCross2 } from "react-icons/rx";

interface SearchBarProps {
  searchText: string;               // valor actual (viene de la URL)
  onSearch: (text: string) => void; // se llama con debounce al escribir
}

const DEBOUNCE_MS = 400;

export default function SearchBar({ searchText = "", onSearch }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timeOutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Si la URL cambia desde fuera (botón atrás, enlace), reflejarlo en el input.
  useEffect(() => {
    if (inputRef.current && inputRef.current.value.trim() !== searchText) {
      inputRef.current.value = searchText;
    }
  }, [searchText]);

  useEffect(() => () => {
    if (timeOutRef.current) clearTimeout(timeOutRef.current);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputText = e.target.value.trim();
    if (timeOutRef.current) clearTimeout(timeOutRef.current);
    timeOutRef.current = setTimeout(() => onSearch(inputText), DEBOUNCE_MS);
  };

  const handleInputClear = () => {
    if (timeOutRef.current) clearTimeout(timeOutRef.current);
    onSearch("");
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.focus();
    }
  };

  return (
    <label
        className="hoverable relative flex flex-row items-center gap-4 bg-dark shadow-2xl backdrop-blur-xl rounded-full px-8 py-4 w-[350px] cursor-text md:w-[550px] lg:w-[650px] border border-white/10 hover:border-white/30 focus-within:border-white/30 transition-colors duration-200 ease-in-out"
        >

        <input
        type="search"
        autoFocus
        className="text-white bg-transparent rounded-full outline-none w-full px-1 [&::-webkit-search-cancel-button]:hidden"
        defaultValue={searchText}
        onChange={handleInputChange}
        ref={inputRef}
        placeholder="Type something to find..."
        aria-label="Search tools"
        />

        <RxCross2
            className={`text-white text-2xl cursor-pointer hover:scale-105 active:scale-95 transition-transform duration-200 ease-in-out ${searchText ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            onClick={handleInputClear}
        />
    </label>
  );
}
