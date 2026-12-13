import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownTrayIcon,
  CopyIcon,
  LinkIcon,
  PhotoIcon,
  ShareIcon,
} from '@/components/Icons';
import { pushToast } from '@/lib/toast';
import { fmtUsd } from '@/lib/format';
import { shareUrlFor } from '@/lib/share';
import {
  canShareImageFile,
  renderShareImage,
  shareImageFileName,
  type ShareImageOptions,
} from '@/lib/shareImage';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

interface Props extends ShareImageOptions {}

export function ShareControls(props: Props) {
  const { poolAddress, pairName, amount } = props;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const url = shareUrlFor(poolAddress, amount, window.location.origin);
  const imageReady = props.impactPct !== null;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function copyLink() {
    const copied = await copyText(url);
    pushToast(copied ? 'Share link copied.' : 'Could not copy the link.', copied ? undefined : 'warn');
  }

  async function shareReport() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Pool Lens — ${pairName}`,
          text: `Exit estimate for ${pairName} with a ${fmtUsd(amount)} sale.`,
          url,
        });
        return;
      } catch (error) {
        if ((error as DOMException)?.name === 'AbortError') return;
      }
    }
    await copyLink();
  }

  async function buildImageFile(): Promise<File> {
    const blob = await renderShareImage(props);
    return new File([blob], shareImageFileName(pairName), { type: 'image/png' });
  }

  function downloadFile(file: File) {
    const objectUrl = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  async function downloadImage() {
    setBusy('download');
    try {
      const file = await buildImageFile();
      downloadFile(file);
      pushToast('Chart image downloaded.');
    } catch {
      pushToast('Could not generate the chart image.', 'warn');
    } finally {
      setBusy(null);
      setOpen(false);
    }
  }

  async function shareImage() {
    setBusy('share');
    try {
      const file = await buildImageFile();
      if (canShareImageFile(file)) {
        await navigator.share({
          files: [file],
          title: `Pool Lens — ${pairName}`,
          text: `Exit estimate for ${pairName} with a ${fmtUsd(amount)} sale.`,
        });
      } else {
        downloadFile(file);
        pushToast('Image sharing is not available here, so the chart image was downloaded.');
      }
    } catch (error) {
      if ((error as DOMException)?.name !== 'AbortError') {
        pushToast('Could not share the chart image.', 'warn');
      }
    } finally {
      setBusy(null);
      setOpen(false);
    }
  }

  const menuItemClass =
    'flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-45';

  return (
    <div ref={rootRef} className="relative flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="btn-ghost px-2.5 py-1.5 text-[10.5px]"
        title="Share options"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <ShareIcon width={12} height={12} />
        Share report
      </button>
      <button
        type="button"
        onClick={copyLink}
        className="btn-ghost px-2.5 py-1.5 text-[10.5px]"
        title={`Copy a link with this pair and a ${fmtUsd(amount)} sale amount`}
      >
        <CopyIcon width={12} height={12} />
        Copy link
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Share options"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-64 rounded-lg border border-white/10 bg-ink-800/95 p-1.5 shadow-glass backdrop-blur-md"
        >
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              setOpen(false);
              void shareReport();
            }}
          >
            <ShareIcon width={15} height={15} className="mt-0.5 shrink-0 text-signal" />
            <span>
              <span className="block text-[11.5px] font-medium text-haze-100">Share report</span>
              <span className="block text-[9.5px] text-haze-500">Send the link with this sale amount</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              setOpen(false);
              void copyLink();
            }}
          >
            <LinkIcon width={15} height={15} className="mt-0.5 shrink-0 text-signal" />
            <span>
              <span className="block text-[11.5px] font-medium text-haze-100">Copy link</span>
              <span className="block text-[9.5px] text-haze-500">Pair and amount in the URL</span>
            </span>
          </button>
          <div className="my-1 border-t border-white/[0.07]" />
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={!imageReady || busy !== null}
            title={imageReady ? 'Create a PNG with the chart and verdict' : 'Wait for the estimate to load'}
            onClick={() => void shareImage()}
          >
            <PhotoIcon width={15} height={15} className="mt-0.5 shrink-0 text-signal" />
            <span>
              <span className="block text-[11.5px] font-medium text-haze-100">
                {busy === 'share' ? 'Preparing image…' : 'Share chart image'}
              </span>
              <span className="block text-[9.5px] text-haze-500">PNG with chart, verdict, and disclaimer</span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            disabled={!imageReady || busy !== null}
            title={imageReady ? 'Download a PNG with the chart and verdict' : 'Wait for the estimate to load'}
            onClick={() => void downloadImage()}
          >
            <ArrowDownTrayIcon width={15} height={15} className="mt-0.5 shrink-0 text-signal" />
            <span>
              <span className="block text-[11.5px] font-medium text-haze-100">
                {busy === 'download' ? 'Preparing image…' : 'Download chart image'}
              </span>
              <span className="block text-[9.5px] text-haze-500">Save the 1200×630 PNG for posting</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
