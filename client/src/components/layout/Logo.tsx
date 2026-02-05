import { useNavigate } from 'react-router-dom';

export default function Logo() {
  const navigate = useNavigate();

  const handleClick = () => {
    navigate('/');
  };

  return (
    <div 
      onClick={handleClick}
      className="flex items-center gap-2 select-none cursor-pointer hover:opacity-80 transition-opacity"
    >
      <img
        src="/logo.png"
        alt="Skribl"
        className="h-8 w-8 md:h-10 md:w-10 rounded-lg shadow-sm ring-1 ring-black/10 dark:ring-white/10"
        draggable={false}
      />
      <div className="flex items-center gap-2">
        <span className="text-xl md:text-2xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent font-heading tracking-tight">
          Skribl
        </span>
        <span className="px-1.5 py-0.5 text-[10px] md:text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-pink-500 rounded-md shadow-sm uppercase tracking-wider">
          Beta
        </span>
      </div>
    </div>
  );
}
