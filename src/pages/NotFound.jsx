import React from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <h1 className="text-8xl font-black text-slate-200">404</h1>
      <h2 className="text-2xl font-bold text-slate-800 -mt-6">Page Not Found</h2>
      <p className="text-sm text-slate-500 max-w-md mt-2 mb-6">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="bg-[#168A45] hover:bg-[#127339] text-white px-6 py-2.5 rounded-md text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-xs"
      >
        <Home className="w-4 h-4" />
        Back to Home
      </Link>
    </div>
  );
};

export default NotFound;
