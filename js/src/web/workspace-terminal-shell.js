// Only these built-ins can access editor files. There is no host or JS fallback.
const HELP = [
  'Browser workspace commands',
  '  ls                 List editor files',
  '  pwd                Show the workspace root',
  '  cat FILE           Print a file',
  '  wc FILE            Count lines, words and bytes',
  '  grep TEXT FILE     Find lines containing literal text',
  '  echo TEXT          Print text',
  '  date               Show the current time',
  '  history            Show commands from this session',
  '  clear              Clear the display',
  'Use quotes for spaces. Redirect output with > FILE or append with >> FILE.',
  'Up/Down recall commands. Ctrl+C cancels input. Ctrl+L clears the display.',
].join('\n');

// Strip terminal controls from file contents, names and error messages.
export function terminalText(value) {
  return value
    .replaceAll('\r\n', '\n')
    .replace(/[\p{Cc}]/gu, (c) => (c === '\n' || c === '\t' ? c : '�'));
}

function parseCommand(line) {
  const words = [];
  let redirect = null;
  let word = '';
  let started = false;
  let quote = '';
  const finish = () => {
    if (started) {
      words.push(word);
      started = false;
      word = '';
    }
  };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) {
        quote = '';
      } else {
        word += c;
      }
    } else if (['"', "'"].includes(c)) {
      started = true;
      quote = c;
    } else if (/\s/u.test(c)) {
      finish();
    } else if (c === '>') {
      finish();
      if (redirect || !words.length) {
        throw new Error('Use COMMAND > FILE or COMMAND >> FILE');
      }
      const append = line[i + 1] === '>';
      if (append) {
        i++;
      }
      redirect = { index: words.length, append };
    } else if (';|&<'.includes(c)) {
      throw new Error('Quote special characters or run one command at a time');
    } else {
      word += c;
      started = true;
    }
  }
  if (quote) {
    throw new Error('Unclosed quote');
  }
  finish();
  if (redirect) {
    if (words.length !== redirect.index + 1 || !words.at(-1)) {
      throw new Error('Specify one output file');
    }
    redirect.name = words.pop();
  }
  return { words, redirect };
}

function run(words, files, history) {
  const [name, ...args] = words;
  const usage = (count, suffix = '') => {
    if (args.length !== count) {
      throw new Error(`Usage: ${name}${suffix}`);
    }
  };
  const read = (path) => {
    const value = files.readFile(path);
    if (value === null) {
      throw new Error(`File not found: ${path}`);
    }
    return value;
  };
  switch (name) {
    case undefined:
      return '';
    case 'help':
      usage(0);
      return `${HELP}\n`;
    case 'pwd':
      usage(0);
      return '/workspace\n';
    case 'date':
      usage(0);
      return `${new Date().toString()}\n`;
    case 'ls':
      usage(0);
      return files
        .listFiles()
        .map((path) => `${path}\n`)
        .join('');
    case 'history':
      usage(0);
      return history.map((cmd, i) => `${i + 1}  ${cmd}\n`).join('');
    case 'echo':
      return `${args.join(' ')}\n`;
    case 'cat':
      usage(1, ' FILE');
      return read(args[0]);
    case 'wc': {
      usage(1, ' FILE');
      const text = read(args[0]);
      const lines = text.match(/\n/g)?.length ?? 0;
      const count = text.match(/\S+/gu)?.length ?? 0;
      const bytes = new TextEncoder().encode(text).length;
      return `${lines} ${count} ${bytes} ${args[0]}\n`;
    }
    case 'grep':
      usage(2, ' TEXT FILE');
      return read(args[1])
        .split(/\r?\n/)
        .filter((line) => line.includes(args[0]))
        .map((line) => `${line}\n`)
        .join('');
    default:
      throw new Error(`${name}: unknown workspace command. Try help.`);
  }
}

export function executeCommand(line, files, history = []) {
  const { words, redirect } = parseCommand(line);
  if (words[0] === 'clear') {
    if (words.length > 1 || redirect) {
      throw new Error('Usage: clear');
    }
    return { clear: true };
  }
  const output = run(words, files, history);
  if (redirect) {
    files.writeFile(redirect.name, output, { append: redirect.append });
    return { output: '' };
  }
  return { output: terminalText(output) };
}
