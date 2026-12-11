import { Bike, ShieldCheck, Zap } from 'lucide-react';
import { useApp } from '../../state/AppProvider';
import RouteWorkbench, { RickshawRules } from '../RouteWorkbench';
import { Badge, Button } from '../ui';

export default function RickshawPanel() {
  const { rickshawType, setRickshawType, setDriverMode, drive, selectedRoute, destination } = useApp();

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Three-wheeler navigation</div>
          <h2 className="mt-0.5 font-display text-[19px] font-semibold text-fg">Rickshaw</h2>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone="ok" dot>
            Access-aware
          </Badge>
          <Badge tone="neutral">Pedal + EV</Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => setRickshawType('pedal')}
          className={`rounded-xl border p-2.5 text-left transition ${
            rickshawType === 'pedal' ? 'border-accent/40 bg-accentSoft' : 'border-line bg-elevated/50 hover:border-muted/30'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-fg">
            <Bike size={14} className={rickshawType === 'pedal' ? 'text-accent' : 'text-muted'} /> Pedal rickshaw
          </div>
          <div className="mt-0.5 text-[9.5px] text-muted">Narrow lanes · slow speed model</div>
        </button>
        <button
          onClick={() => setRickshawType('ev')}
          className={`rounded-xl border p-2.5 text-left transition ${
            rickshawType === 'ev' ? 'border-accent/40 bg-accentSoft' : 'border-line bg-elevated/50 hover:border-muted/30'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-fg">
            <Zap size={14} className={rickshawType === 'ev' ? 'text-accent' : 'text-muted'} /> Electric
          </div>
          <div className="mt-0.5 text-[9.5px] text-muted">Permitted e-rickshaw · same access</div>
        </button>
      </div>

      <RouteWorkbench rickshaw />

      <RickshawRules />

      <div className="rounded-xl border border-line bg-elevated/40 p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
          <ShieldCheck size={12} /> Driver & passenger modes
        </div>
        <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
          Driver mode enlarges every control and reads the next street aloud. Passenger mode is the
          standard view. Live sharing is only ever started with your explicit consent.
        </p>
        <Button
          className="mt-2.5 w-full"
          variant={drive ? 'secondary' : 'soft'}
          icon={<Zap size={13} />}
          onClick={() => setDriverMode(true)}
          disabled={!destination || !selectedRoute?.available}
        >
          Open driver mode
        </Button>
        {!destination && (
          <p className="mt-1.5 text-center text-[9.5px] text-muted">Pick a destination to enable driver mode.</p>
        )}
      </div>
    </div>
  );
}
