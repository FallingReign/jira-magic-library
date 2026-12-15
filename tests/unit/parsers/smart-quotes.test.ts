import { parseInput } from '../../../src/parsers/InputParser.js';

const L = '\u201C';
const R = '\u201D';

describe('smart quote delimiters', () => {
  it('parses a multi-line YAML value wrapped in curly quotes (Slack input)', async () => {
    const data = `project: zul\nissue type: Task\ndescription: ${L}multiple\n\nline\ntest${R}\noriginal estimate: 1d`;
    const result = await parseInput({ data, format: 'yaml' });
    expect(result.data).toEqual([{
      project: 'zul',
      'issue type': 'Task',
      description: 'multiple\nline test',
      'original estimate': '1d',
    }]);
  });

  it('strips curly quotes wrapping a single-line YAML value and list item', async () => {
    const data = `summary: ${L}Hello${R}\nlabels:\n  - ${L}one${R}`;
    const result = await parseInput({ data, format: 'yaml' });
    expect(result.data).toEqual([{ summary: 'Hello', labels: ['one'] }]);
  });

  it('keeps curly quotes inside YAML text', async () => {
    const data = `summary: He said ${L}hi${R}`;
    const result = await parseInput({ data, format: 'yaml' });
    expect(result.data).toEqual([{ summary: `He said ${L}hi${R}` }]);
  });

  it('parses JSON written with curly quotes, keeping inner ones', async () => {
    const data = `{${L}Summary${R}: ${L}Say ${L}hi${R} now${R}, ${L}Project${R}: ${L}ZUL${R}}`;
    const result = await parseInput({ data, format: 'json' });
    expect(result.data).toEqual([{ Summary: `Say ${L}hi${R} now`, Project: 'ZUL' }]);
  });

  it('parses CSV fields wrapped in curly quotes', async () => {
    const data = `Project,Summary\nZUL,${L}A, B${R}`;
    const result = await parseInput({ data, format: 'csv' });
    expect(result.data).toEqual([{ Project: 'ZUL', Summary: 'A, B' }]);
  });

  it('leaves literal blocks untouched', async () => {
    const data = `Summary: x\nDescription: <<<\n${L}keep${R}\n>>>`;
    const result = await parseInput({ data, format: 'yaml' });
    expect(result.data).toEqual([{ Summary: 'x', Description: `${L}keep${R}` }]);
  });
});
