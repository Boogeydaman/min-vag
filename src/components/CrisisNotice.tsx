import { setUI, useUI } from '../lib/store';
import { go } from '../lib/router';
import { useLiveQuery } from 'dexie-react-hooks';
import { currentProgram } from '../omstallning/data';

/** Visas diskret om något du skrivit tyder på att du mår riktigt dåligt. */
export function CrisisNotice() {
  const show = useUI((s) => s.crisisNotice);
  const program = useLiveQuery(() => currentProgram(), []);
  if (!show) return null;
  return (
    <div className="notice" role="status">
      <p style={{ marginBottom: 10 }}>
        Det du skrev låter tungt. Du behöver inte bära det ensam. Om du mår riktigt dåligt finns det människor att prata med, dygnet runt.
      </p>
      {program && (program.status === 'aktiv' || program.pause?.wellbeing) && (
        <p className="muted small" style={{ marginBottom: 10 }}>Omställningens krav är pausade. Hälsa går före programmet.</p>
      )}
      <div className="row">
        <button className="btn small" onClick={() => { setUI({ crisisNotice: false }); go('/jag/stod'); }}>
          Visa vart jag kan vända mig
        </button>
        <button className="btn ghost small" onClick={() => setUI({ crisisNotice: false })}>
          Inte nu
        </button>
      </div>
    </div>
  );
}
