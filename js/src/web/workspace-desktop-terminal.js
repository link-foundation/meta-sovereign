// This runs only in the dedicated desktop terminal, never in the SPA.
export const mountDesktopTerminal = (bridge, Terminal, FitAddon) => {
  const term = new Terminal({
    fontSize: 14,
    scrollback: 3000,
    theme: { background: '#141414' },
    screenReaderMode: true,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.open(document.body);
  const size = () => {
    fit.fit();
    bridge.resize(term.cols, term.rows);
  };
  const resize = new window.ResizeObserver(size);
  resize.observe(document.body);
  term.onData((value) => {
    for (let i = 0; i < value.length; i += 32768) {
      bridge.write(value.slice(i, i + 32768));
    }
  });
  bridge.listen((type, value, ack) => {
    if (type === 'ready') {
      size();
      term.focus();
    } else if (type === 'data') {
      term.write(value, ack);
    } else if (type === 'exit') {
      term.options.disableStdin = true;
      term.writeln(`\r\n[Shell exited with code ${value}]`);
    }
  });
};
