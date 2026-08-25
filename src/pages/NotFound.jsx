import React from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const NotFound = () => {
  const { t } = useLanguage();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <h1 className="text-7xl sm:text-8xl font-extrabold text-slate-200 font-heading">404</h1>
      <h2 className="text-xl sm:text-2xl font-bold text-slate-800 -mt-2 sm:-mt-4 font-heading">
        {t('common.pageNotFound', 'Page Not Found')}
      </h2>
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-2 mb-6 font-medium leading-relaxed">
        {t('common.notFoundMsg', 'The page you are looking for does not exist or has been moved to another section.')}
      </p>
      <Link
        to="/"
        className="bg-[#168A45] hover:bg-[#127339] text-white px-6 py-3 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all shadow-xs hover:shadow-md"
      >
        <Home className="w-4 h-4" />
        <span>{t('footer.homePage', 'Back to Home')}</span>
      </Link>
    </div>
  );
};

export default NotFound;
