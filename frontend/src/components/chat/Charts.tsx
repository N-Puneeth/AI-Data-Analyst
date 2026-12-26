import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { downloadChart } from '../../lib/files';
import { sessionsApi } from '../../services/api';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Dialog from '../ui/Dialog';
import Skeleton from '../ui/Skeleton';

interface Props {
  chatId: number;
  messageId: number | string;
  count: number;
}

/** Loads the saved charts of a message. Click one to see it larger. */
export default function Charts({ chatId, messageId, count }: Props) {
  const [images, setImages] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  useEffect(() => {
    if (failed) return;
    sessionsApi.charts(chatId, messageId).then(setImages).catch(() => setFailed(true));
  }, [chatId, messageId, failed]);

  if (failed) {
    return (
      <Alert kind="error" action={<Button variant="secondary" size="sm" onClick={() => setFailed(false)}>Try again</Button>}>
        The charts could not be loaded.
      </Alert>
    );
  }
  if (!images) return <Skeleton className="aspect-16/9 w-full" />;
  if (images.length < count) {
    return <Alert kind="warning">{images.length === 0 ? 'The charts of this answer are' : 'Some charts of this answer are'} no longer on the server. Ask again to create them.</Alert>;
  }

  return (
    <div className="grid gap-4">
      {images.map((image, index) => (
        <button
          key={index}
          type="button"
          onClick={() => setOpenIndex(index)}
          aria-label={`Open chart ${index + 1} larger`}
          className="p-2 bg-white border border-line hover:border-field rounded-md cursor-zoom-in break-inside-avoid"
        >
          <img src={`data:image/png;base64,${image}`} alt={`Chart ${index + 1}`} className="w-full h-auto" />
        </button>
      ))}
      {openIndex !== null && (
        <Dialog title={`Chart ${openIndex + 1}`} shape="large" onClose={() => setOpenIndex(null)}>
          <div className="p-2 bg-white rounded-md">
            <img src={`data:image/png;base64,${images[openIndex]}`} alt={`Chart ${openIndex + 1}, larger`} className="w-full max-h-[70dvh] object-contain" />
          </div>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => downloadChart(images[openIndex], openIndex + 1)}>
            <Download className="size-4" />Download PNG
          </Button>
        </Dialog>
      )}
    </div>
  );
}
