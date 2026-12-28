import { Spinner } from '@/components/kino/spinner';
import { RasavaLogo } from '@/icons';

export function LogoLoading({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 text-center">
      <div className="bg-foreground text-background flex size-10 items-center justify-center rounded-lg">
        <RasavaLogo className="size-5" />
      </div>
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Spinner className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
    </div>
  );
}
