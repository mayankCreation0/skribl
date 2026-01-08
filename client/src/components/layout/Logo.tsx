export default function Logo() {
  return (
    <div className="flex items-center gap-2 select-none">
      <img
        src="/logo.png"
        alt="Skribl"
        className="h-8 w-8 md:h-10 md:w-10 rounded-lg shadow-sm ring-1 ring-black/10 dark:ring-white/10"
        draggable={false}
      />
      <span className="text-xl md:text-2xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading tracking-tight">
        Skribl
      </span>
    </div>
  );
}
