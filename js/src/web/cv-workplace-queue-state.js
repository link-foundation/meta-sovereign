import { useEffect, useRef, useState } from 'react';

export const useCvWorkplaceQueue = ({ api, browserSlot, run, preparation }) => {
  const [snapshot, setSnapshot] = useState(null);
  const [failed, setFailed] = useState(null);
  const [selected, setSelected] = useState(null);
  const [editorSlot, setEditorSlot] = useState(null);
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
  useEffect(() => {
    setSelected(null);
    setEditorSlot(null);
  }, [api, browserSlot]);
  return {
    items: snapshot?.browserSlot === browserSlot ? snapshot.items : [],
    failed: failed === browserSlot,
    selected: selected?.browserSlot === browserSlot ? selected : null,
    select: (plan) =>
      setSelected({
        browserSlot,
        fingerprint: plan.fingerprint,
        language: plan.source.identity.language,
        title: plan.source.identity.title,
        company: plan.desired.company,
        position: plan.desired.position,
      }),
    clearSelection: () => setSelected(null),
    reload: () => run('cv-workplace-queue', load),
    add: (fingerprint, counterpartFingerprint) =>
      run('cv-workplace-queue-add', async () => {
        const current = generation.current;
        const answer = await api.vacancyCvWorkplaceQueueAdd({
          browserSlot,
          fingerprint,
          ...(counterpartFingerprint && { counterpartFingerprint }),
        });
        if (current === generation.current) {
          if (counterpartFingerprint) {
            setSelected(null);
          }
          await load();
        }
        return answer;
      }),
    withdraw: (item) =>
      run('cv-workplace-queue-withdraw', async () => {
        const current = generation.current;
        const answer = await api.vacancyCvWorkplaceQueueWithdraw({
          browserSlot,
          fingerprint: item.fingerprint,
        });
        if (current === generation.current) {
          await load();
        }
        return answer;
      }),
    dedicatedEditor: editorSlot === browserSlot,
    setDedicatedEditor: (enabled) =>
      setEditorSlot(enabled ? browserSlot : null),
    prepare: (item, observeExisting = false) =>
      preparation.prepareQueuedWorkplace(item, {
        observeExisting,
        openEditor: editorSlot === browserSlot,
      }),
  };
};
