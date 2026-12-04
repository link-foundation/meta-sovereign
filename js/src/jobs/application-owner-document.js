// This evaluator is installed only on a reviewed Jobs browser. Notify the
// worker with an opaque lease, never with page content or a claimed answer.
/* eslint-disable max-lines-per-function -- The DOM admission and listener share one serializable closure. */
export const applicationOwnerDocument = (input) => {
  const { document: doc } = globalThis;
  const key = Symbol.for('meta-sovereign.jobs.owner-answers.v1');
  const prior = doc[key];
  if (input.action !== 'attach') {
    prior?.[input.action]?.(input.lease, input.edits);
    return;
  }
  const current = () =>
    globalThis.location.href === input.pageUrl &&
    doc[Symbol.for('meta-sovereign.jobs.application-document.v1')] ===
      input.documentKey;
  const visible = (node) => {
    const style = globalThis.getComputedStyle(node);
    return (
      node.isConnected &&
      !node.closest('[hidden], [inert], [aria-hidden="true"]') &&
      !['hidden', 'collapse'].includes(style.visibility) &&
      style.display !== 'none' &&
      node.getClientRects().length > 0
    );
  };
  const rootedForm = () => {
    if (
      !current() ||
      [...doc.querySelectorAll(input.holdSelector)].some(visible)
    ) {
      return null;
    }
    const submits = [...doc.querySelectorAll(input.submitSelector)].filter(
      visible
    );
    const form = submits.length === 1 ? submits[0].form : null;
    return form && visible(form) && !form.querySelector('iframe') ? form : null;
  };
  const controls = () => [...doc.querySelectorAll(input.fieldSelector)];
  const questionControl = (form, node) =>
    node &&
    node.form === form &&
    form.contains(node) &&
    node.matches(
      'textarea,select,input:not([type]),input:is([type="text"],[type="email"],[type="tel"],[type="url"],[type="number"],[type="date"],[type="radio"],[type="checkbox"])'
    ) &&
    node.closest('[data-qa="task-body"]') &&
    !node.closest('[data-qa="magritte-select-option-list"]') &&
    !node.matches(input.letterSelector) &&
    !node.matches(':disabled,[readonly],[aria-disabled="true"]') &&
    visible(node);
  const form = rootedForm();
  const nodes = form ? controls() : [];
  const groups = new Map(
    input.groups
      .map((indices) => [
        indices.join(','),
        indices.map((index) => nodes[index]),
      ])
      .filter(([, members]) =>
        members.every((node) => questionControl(form, node))
      )
  );
  if (!groups.size) {
    prior?.stop(input.lease);
    return false;
  }
  if (prior?.matches(input.lease, form, groups)) {
    return true;
  }
  prior?.stop(input.lease);
  const byControl = new Map(
    [...groups].flatMap(([group, members]) =>
      members.map((member) => [member, group])
    )
  );
  const signature = (members) => {
    const values = [];
    for (const node of members) {
      if (node.type === 'checkbox' || node.type === 'radio') {
        values.push([node.checked, node.indeterminate]);
      } else if (node.tagName === 'SELECT') {
        if (node.selectedOptions.length > 100) {
          return null;
        }
        values.push(
          Array.from(node.selectedOptions, (option) => [
            option.index,
            option.label.slice(0, 2001),
          ])
        );
      } else {
        if (node.value.length > 2000) {
          return null;
        }
        values.push(node.value);
      }
    }
    const snapshot = JSON.stringify(values);
    return snapshot.length <= 4000 ? snapshot : null;
  };
  const baseline = new Map(
    [...groups].map(([group, members]) => [group, signature(members)])
  );
  const edits = new Map();
  let timer;
  let paused = false;
  const schedule = () => {
    globalThis.clearTimeout(timer);
    if (!paused && edits.size) {
      timer = globalThis.setTimeout(
        () =>
          Promise.resolve(globalThis[input.binding]?.(input.lease)).catch(
            () => {}
          ),
        input.delay + 25
      );
    }
  };
  const observe = (event) => {
    const group = byControl.get(event.target);
    if (
      paused ||
      !event.isTrusted ||
      event.isComposing ||
      !group ||
      rootedForm() !== form
    ) {
      return;
    }
    const members = groups.get(group);
    if (!members.every((node) => questionControl(form, node))) {
      return;
    }
    const value = signature(members);
    if (value === null || value === baseline.get(group)) {
      edits.delete(group);
    } else if (value !== edits.get(group)?.value) {
      edits.set(group, {
        value,
        version: globalThis.crypto.randomUUID(),
        at: globalThis.performance.now(),
      });
    }
    schedule();
  };
  const scope = (lease, challenge) => {
    if (lease !== input.lease || paused || !edits.size) {
      return null;
    }
    if (challenge || rootedForm() !== form) {
      edits.clear();
      return null;
    }
    const currentNodes = controls();
    const admitted = [];
    for (const [group, edit] of edits) {
      const members = groups.get(group);
      if (
        globalThis.performance.now() - edit.at >= input.delay &&
        group
          .split(',')
          .every(
            (index, offset) =>
              currentNodes[index] === members[offset] &&
              questionControl(form, members[offset])
          ) &&
        signature(members) === edit.value
      ) {
        admitted.push([group, edit.version]);
      }
    }
    return admitted.length
      ? {
          form,
          controls: new Set(admitted.flatMap(([group]) => groups.get(group))),
          edits: admitted,
        }
      : null;
  };
  const stop = (lease) => {
    if (lease === input.lease) {
      globalThis.clearTimeout(timer);
      doc.removeEventListener('input', observe, true);
      doc.removeEventListener('change', observe, true);
      doc.removeEventListener('compositionend', observe, true);
      delete doc[key];
    }
  };
  doc[key] = {
    scope,
    stop,
    matches: (lease, nextForm, nextGroups) =>
      lease === input.lease &&
      form === nextForm &&
      groups.size === nextGroups.size &&
      [...groups].every(([group, members]) =>
        members.every((node, index) => nextGroups.get(group)?.[index] === node)
      ),
    pause: (lease) => {
      if (lease === input.lease) {
        paused = true;
        globalThis.clearTimeout(timer);
      }
    },
    resume: (lease) => {
      if (lease === input.lease) {
        paused = false;
        schedule();
      }
    },
    acknowledge: (lease, saved) => {
      if (lease === input.lease) {
        for (const [group, version] of saved) {
          const edit = edits.get(group);
          if (edit?.version === version) {
            baseline.set(group, edit.value);
            edits.delete(group);
          }
        }
      }
    },
  };
  doc.addEventListener('input', observe, true);
  doc.addEventListener('change', observe, true);
  doc.addEventListener('compositionend', observe, true);
  return true;
};
