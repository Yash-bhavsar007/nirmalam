import React, { useState, useEffect, useCallback } from 'react';
import { userService } from '../../services/userService';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import Loading from '../../components/Loading';
import UserAvatar from '../../components/UserAvatar';
import { Mail, Phone, MapPin } from 'lucide-react';

const Citizens = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [citizens, setCitizens] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCitizens = useCallback(async () => {
    setLoading(true);
    try {
      const data = await userService.getCitizens();
      setCitizens(data);
    } catch {
      showToast('Failed to load citizens', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchCitizens();
  }, [fetchCitizens]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-[10px] p-6 border border-slate-100 shadow-soft flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">{t('nav.citizens', 'Citizens')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('auth.signUpSubtitle', 'Directory of registered citizens and waste report contributors.')}
          </p>
        </div>
        <span className="text-xs bg-[#EAF7EE] text-[#168A45] font-bold px-3 py-1.5 rounded-full border border-emerald-200">
          {citizens.length} {t('nav.citizens', 'Citizens')}
        </span>
      </div>

      {loading ? (
        <Loading text="Loading citizens list..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {citizens.map((citizen) => (
            <div
              key={citizen.id}
              className="bg-white rounded-[10px] p-5 border border-slate-100 shadow-soft hover:shadow-card transition-all space-y-4"
            >
              <div className="flex items-center gap-3.5">
                <UserAvatar src={citizen.avatar} name={citizen.name} size="md" className="w-12 h-12 text-sm" />
                <div>
                  <h3 className="font-bold text-sm text-slate-800">{citizen.name}</h3>
                  <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                    ID: {citizen.id}
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600">
                <p className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{citizen.email}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{citizen.phone || '+91 98765 43210'}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{citizen.address || 'Ahmedabad'}</span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400">Complaints Filed:</span>
                <span className="font-bold text-[#168A45] bg-[#EAF7EE] px-2.5 py-0.5 rounded-full">
                  {citizen.complaintsCount || 1} Reports
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Citizens;
