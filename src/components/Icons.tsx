import type { ImgHTMLAttributes } from 'react';

export {
  MagnifyingGlassIcon as SearchIcon,
  ArrowRightIcon as ArrowRight,
  ArrowTopRightOnSquareIcon as ExternalLink,
  InformationCircleIcon as InfoIcon,
  LockClosedIcon as LockIcon,
  PlusIcon,
  XMarkIcon as XIcon,
  CheckIcon,
  GlobeAltIcon as CompassIcon,
  RectangleStackIcon as LayersIcon,
  ChartBarIcon as ChartIcon,
  ExclamationTriangleIcon as AlertIcon,
  ShieldCheckIcon as ShieldIcon,
  SparklesIcon as SparkIcon,
  ClipboardDocumentIcon as CopyIcon,
  SignalIcon as WaveIcon,
  ShareIcon,
  BellIcon,
  BellAlertIcon,
  ArrowUpIcon as ArrowUp,
  ArrowDownIcon as ArrowDown,
  PhotoIcon,
  ArrowDownTrayIcon,
  LinkIcon,
  AdjustmentsHorizontalIcon,
} from '@heroicons/react/24/outline';

export function LogoMark({
  className = 'h-8 w-8',
  alt = '',
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      src="/icon.svg"
      alt={alt}
      className={className}
      draggable={false}
      {...props}
    />
  );
}
