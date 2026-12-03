import { AlertOctagon, AlertTriangle, ShieldCheck } from 'lucide-react';
import type { RiskLevel } from '../types/situation';

interface RiskIndicatorProps {
  level: RiskLevel;
  size?: 'sm' | 'md' | 'lg';
}

export function RiskIndicator({ level, size = 'md' }: RiskIndicatorProps) {
  const styles: Record<
    RiskLevel,
    { container: string; iconColor: string; Icon: typeof ShieldCheck }
  > = {
    'LOW RISK': {
      container: 'bg-[#00C878]/12 text-[#00C878] border-[#00C878]/35',
      iconColor: 'text-[#00C878]',
      Icon: ShieldCheck,
    },
    'MEDIUM RISK': {
      container: 'bg-[#FFC247]/12 text-[#FFC247] border-[#FFC247]/35',
      iconColor: 'text-[#FFC247]',
      Icon: AlertTriangle,
    },
    'HIGH RISK': {
      container: 'bg-[#FF8A32]/14 text-[#FF8A32] border-[#FF8A32]/40',
      iconColor: 'text-[#FF8A32]',
      Icon: AlertOctagon,
    },
  };

  const config = styles[level] || styles['MEDIUM RISK'];
  const { Icon } = config;

  const sizeClasses =
    size === 'lg'
      ? 'px-3.5 py-2 text-sm gap-2'
      : size === 'sm'
      ? 'px-2 py-1 text-xs gap-1.5'
      : 'px-2.5 py-1.5 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-semibold tracking-wide border rounded-md whitespace-nowrap shrink-0 ${config.container} ${sizeClasses}`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${config.iconColor}`} aria-hidden="true" />
      <span>{level}</span>
    </span>
  );
}
