import { useEffect, useRef, useState } from 'react';

export const useCvWorkplaceQueue = ({ api, browserSlot, run, preparation }) => {
  const [snapshot, setSnapshot] = useState(null);
  const [failed, setFailed] = useState(null);
  const generation = useRef(0);
  const load = async () => {
    const current = ++generation.current;
    try {
      const answer = await api.vacancyCvWorkplaceQueue({ browserSlot });
      if (current === generation.current) {
        setSnapshot({ browserSlot, items: answer.items });
        setFailed(null);
      }
      return answer;
    } catch (error) {
      if (current === generation.current) {
        setFailed(browserSlot);
      }
      throw error;
    }
  };
  useEffect(() => {
    void load().catch(() => {});
    return () => {
      generation.current++;
    };
  }, [
    api,
    browserSlot,
    preparation.preparation?.requestId,
    preparation.preparation?.state,
    preparation.lastQueueRefusal,
  ]);
  return {
    items: snapshot?.browserSlot === browserSlot ? snapshot.items : [],
    failed: failed === browserSlot,
    reload: () => run('cv-workplace-queue', load),
    add: (fingerprint) =>
      run('cv-workplace-queue-add', async () => {
        const current = generation.current;
        const answer = await api.vacancyCvWorkplaceQueueAdd({
          browserSlot,
          fingerprint,
        });
        if (current === generation.current) {
          await load();
        }
        return answer;
      }),
    prepare: preparation.prepareQueuedWorkplace,
  };
};
