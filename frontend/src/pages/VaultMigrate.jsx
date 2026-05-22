import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVault } from '../contexts/VaultContext';
import { apiGet, apiPost } from '../lib/api';
import { encryptExpenseFields } from '../lib/crypto';
import { Progress } from '../components/ui/progress';
import { Button } from '../components/ui/button';
import { ShieldCheck } from 'lucide-react';

const BATCH_SIZE = 200;
const START_YEAR = 2020;

export default function VaultMigrate() {
  const navigate = useNavigate();
  const { dek, markMigrationDone } = useVault();
  const [status, setStatus] = useState('idle'); // idle | running | done | error
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (dek) runMigration();
  }, [dek]);

  const runMigration = async () => {
    setStatus('running');
    try {
      // Fetch all expenses across years
      const currentYear = new Date().getFullYear();
      const years = Array.from({ length: currentYear - START_YEAR + 1 }, (_, i) => START_YEAR + i);
      let allExpenses = [];
      for (const year of years) {
        const res = await apiGet(`/expenses?year=${year}`);
        if (res.ok) {
          const data = await res.json();
          allExpenses = allExpenses.concat(data);
        }
      }

      // Only migrate expenses that are NOT yet encrypted and have plaintext data
      const toMigrate = allExpenses.filter(e => !e.encrypted && e.description != null);
      setProgress({ current: 0, total: toMigrate.length });

      if (toMigrate.length === 0) {
        await markMigrationDone();
        setStatus('done');
        setTimeout(() => navigate('/dashboard'), 1000);
        return;
      }

      // Process in batches
      for (let i = 0; i < toMigrate.length; i += BATCH_SIZE) {
        const batch = toMigrate.slice(i, i + BATCH_SIZE);
        const items = await Promise.all(batch.map(async (e) => {
          const enc = await encryptExpenseFields(dek, {
            description: e.description,
            value_usd: e.value_usd || 0,
            value_brl: e.value_brl || 0,
          });
          return { expense_id: e.expense_id, ...enc };
        }));
        await apiPost('/expenses/migrate', { items });
        setProgress({ current: Math.min(i + BATCH_SIZE, toMigrate.length), total: toMigrate.length });
      }

      await markMigrationDone();
      setStatus('done');
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setErrorMsg('Ocorreu um erro durante a migração. Tente novamente.');
      setStatus('error');
    }
  };

  const percentage = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <ShieldCheck className="h-12 w-12 text-primary" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Criptografando seus dados</h1>
          <p className="text-muted-foreground text-sm">
            Seus gastos existentes estão sendo migrados para armazenamento criptografado. Não feche esta página.
          </p>
        </div>

        {(status === 'running' || status === 'done') && (
          <div className="space-y-3">
            <Progress value={status === 'done' ? 100 : percentage} className="h-3" />
            <p className="text-sm text-muted-foreground">
              {status === 'done'
                ? 'Migração concluída!'
                : progress.total === 0
                  ? 'Verificando dados...'
                  : `Migrando ${progress.current} de ${progress.total} gastos...`}
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <p className="text-sm text-destructive">{errorMsg}</p>
            <Button onClick={runMigration} className="w-full">Tentar novamente</Button>
          </div>
        )}
      </div>
    </div>
  );
}
