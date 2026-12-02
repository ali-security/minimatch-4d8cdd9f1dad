// escape() output must only ever match the literal string that was
// escaped, even when it starts with '!' or '#', or is combined with a
// brace group.
import t from 'tap'

// a literal backslash in a path is a separator on windows
const posix = { platform: 'linux' }
const win = { windowsPathsNoEscape: true }

// run on the native platform, and also as the other kind of platform
const platforms =
  process.platform === 'win32' ? ['', 'linux'] : ['', 'win32']
const envPlatform = process.env.__MINIMATCH_TESTING_PLATFORM__

for (const platform of platforms) {
  t.test(platform || `native (${process.platform})`, async t => {
    if (platform) process.env.__MINIMATCH_TESTING_PLATFORM__ = platform
    else delete process.env.__MINIMATCH_TESTING_PLATFORM__
    t.teardown(() => {
      if (envPlatform === undefined) {
        delete process.env.__MINIMATCH_TESTING_PLATFORM__
      } else process.env.__MINIMATCH_TESTING_PLATFORM__ = envPlatform
    })
    const { minimatch, escape, braceExpand } = await t.mockImport(
      '../dist/esm/index.js',
      {}
    )
    runTests(t, minimatch, escape, braceExpand)
  })
}

function runTests(t, minimatch, escape, braceExpand) {
  t.test('leading ! is not a negation', t => {
    for (const o of [posix, win]) {
      const p = escape('!secret.txt', o)
      t.equal(minimatch('!secret.txt', p, o), true, JSON.stringify([p, o]))
      t.equal(minimatch('passwd', p, o), false, JSON.stringify([p, o]))
      t.equal(minimatch('secret.txt', p, o), false, JSON.stringify([p, o]))
      t.equal(minimatch('x', p, o), false, JSON.stringify([p, o]))
    }
    // with extglobs disabled, the windows encoding fails closed
    const p = escape('!a', win)
    t.equal(minimatch('b', p, { ...win, noext: true }), false)
    t.equal(minimatch('a', p, { ...win, noext: true }), false)
    t.end()
  })

  t.test('leading # is not a comment', t => {
    for (const o of [posix, win]) {
      const p = escape('#notes.md', o)
      t.equal(minimatch('#notes.md', p, o), true, JSON.stringify([p, o]))
      t.equal(minimatch('notes.md', p, o), false, JSON.stringify([p, o]))
    }
    t.end()
  })

  t.test('escaped backslash survives brace expansion', t => {
    const p = escape('x\\*') + '.{js,ts}'
    t.equal(minimatch('x\\*.js', p, posix), true)
    t.equal(minimatch('x\\*.ts', p, posix), true)
    t.equal(minimatch('x\\anything.js', p, posix), false)
    t.equal(minimatch('x\\.js', p, posix), false)

    // user-supplied brace group
    const p2 = escape('x\\*{,}')
    t.equal(minimatch('x\\anything', p2, posix), false)
    t.equal(minimatch('x\\*', p2, posix), true)

    // literal backslash before a brace
    const p3 = escape('\\{') + '.{js,ts}'
    t.equal(minimatch('\\{.js', p3, posix), true)
    t.equal(minimatch('{.js', p3, posix), false)

    // odd runs still escape the next character as before
    t.same(braceExpand('a\\{b,c}'), ['a{b,c}'])
    t.same(braceExpand('a\\\\{b,c}'), ['a\\\\b', 'a\\\\c'])
    t.equal(minimatch('a\\b', 'a\\\\{b,c}', posix), true)
    t.equal(minimatch('ab', 'a\\\\{b,c}', posix), false)
    t.end()
  })

  t.test('private use characters do not defeat the fix', t => {
    let pua = ''
    for (let c = 0xe000; c <= 0xf8ff; c++) pua += String.fromCharCode(c)
    const p = escape('x\\*' + pua) + '.{js,ts}'
    t.equal(minimatch('x\\*' + pua + '.js', p, posix), true)
    t.equal(minimatch('x\\ZZZ' + pua + '.js', p, posix), false)
    t.end()
  })
}
