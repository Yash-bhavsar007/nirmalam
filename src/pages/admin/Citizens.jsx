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
      setCitizens(Array.isArray(data) ? data : []);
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
    <div className="space-y-6 pb-12 overflow-x-hidden">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight font-heading">{t('nav.citizens', 'Citizens Directory')}</h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Directory of registered municipal citizens and active waste report contributors.
          </p>
        </div>
        <span className="text-xs bg-emerald-50 text-emerald-800 font-bold px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-2xs self-start sm:self-auto">
          {citizens.length} {t('common.all', 'Registered Citizens')}
        </span>
      </div>

      {loading ? (
        <Loading text={t('common.loading', 'Loading citizens list...')} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {citizens.map((citizen) => (
            <div
              key={citizen.id}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-card hover:border-slate-300 transition-all space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <UserAvatar src={citizen.avatar} name={citizen.name} size="md" className="w-12 h-12 text-sm shadow-2xs" />
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{citizen.name}</h3>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono font-bold">
                      ID: {citizen.id}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600 font-medium">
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
                    <span className="truncate">{citizen.address || 'Ahmedabad, Gujarat'}</span>
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-400">Complaints Filed:</span>
                <span className="font-bold text-[#168A45] bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 shadow-2xs">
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
