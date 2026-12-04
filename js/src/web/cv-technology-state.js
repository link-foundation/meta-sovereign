import { useEffect, useRef, useState } from 'react';

export const useCvTechnologyReview = ({
  api,
  values,
  run,
  technology,
  refreshKey,
  lastSavedAt,
}) => {
  const [{ review, refreshAfter }, setRecord] = useState({ review: null });
  const [choices, setChoices] = useState({ ru: '', en: '' });
  const [selected, setSelected] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const generation = useRef(0);
  const browserSlot = values.browserSlot;
  const accept = (answer, current, previousDraft) => {
    if (current === generation.current) {
      setRecord(answer);
      if (
        answer.review?.fingerprint !== previousDraft ||
        previousDraft === undefined
      ) {
        setSelected(answer.review?.selected ?? []);
      }
      setLoadError(false);
    }
    return answer;
  };
  const load = async (current) =>
    accept(await api.vacancyCvTechnologyReviewStored({ browserSlot }), current);
  useEffect(() => {
    const current = ++generation.current;
    setRecord({ review: null });
    setChoices({ ru: '', en: '' });
    setSelected([]);
    setLoadError(false);
    void load(current).catch(() => {
      if (current === generation.current) {
        setLoadError(true);
      }
    });
    return () => {
      generation.current++;
    };
  }, [api, browserSlot]);
  useEffect(() => {
    if (refreshKey || lastSavedAt) {
      const current = ++generation.current;
      void load(current).catch(() => {
        if (current === generation.current) {
          setLoadError(true);
        }
      });
    }
  }, [api, browserSlot, refreshKey, lastSavedAt]);
  return {
    review,
    refreshAfter,
    choices,
    selected,
    loadError,
    checkEvidence: api.vacancyCvTechnologyReviewEvidence,
    choose: (language, value) =>
      setChoices((old) => ({ ...old, [language]: value })),
    select: (id, checked) =>
      setSelected((old) =>
        checked
          ? [...new Set([...old, id])]
          : old.filter((value) => value !== id)
      ),
    generate: (chosen, application) =>
      run('technology-review', async () => {
        const current = generation.current;
        if (chosen.some((item) => !item) || technology.dirty) {
          throw new Error('jobs-technology-resume');
        }
        return accept(
          await api.vacancyCvTechnologyReview({
            browserSlot,
            ...(application && { application }),
            revision: technology.catalog.revision,
            exports: chosen.map((item) => ({
              exportId: item.exportId,
              hash: item.hash,
            })),
          }),
          current,
          application && review?.status === 'draft'
            ? review.fingerprint
            : undefined
        );
      }),
    replan: (applicationExport) =>
      run('technology-review-replan', async () => {
        const current = generation.current;
        return accept(
          await api.vacancyCvTechnologyReviewReplan({
            browserSlot,
            ...(applicationExport
              ? { applicationExport }
              : { fingerprint: review?.fingerprint }),
          }),
          current,
          review?.fingerprint
        );
      }),
    save: (approvalScope) =>
      run('technology-review-save', async () => {
        const current = generation.current;
        return accept(
          await api.vacancyCvTechnologyReviewSave({
            browserSlot,
            fingerprint: review.fingerprint,
            selected,
            ...approvalScope,
          }),
          current
        );
      }),
    reload: () =>
      run('technology-review-reload', () => load(++generation.current)),
  };
};
