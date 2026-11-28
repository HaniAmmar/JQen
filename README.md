# JQen

Render templates in the browser with a C++ engine compiled to WebAssembly. Variables, loops, conditions, and math, all driven by JSON data.

**[Try it live in the JQen Tool](https://haniammar.github.io/JQen-Tool)**

## Table of Contents

- [What is JQen?](#what-is-jqen)
- [Features](#features)
- [Quick Start](#quick-start)
- [Usage](#usage)
  - [Live Testing](#live-testing)
  - [Variable](#variable)
  - [Math](#math)
  - [Inline If](#inline-if)
  - [Loop](#loop)
  - [If Condition](#if-condition)
- [Escaping and Security](#escaping-and-security)
- [Template Caching](#template-caching)
- [Page Example](#page-example)
- [Reference](#reference)
- [Build WASM](#build-wasm)
- [Test](#test)
- [License](#license)

---

## What is JQen?

JQen is a WebAssembly-based template engine for browser environments. It uses the core rendering logic from [Qentem Engine](https://github.com/HaniAmmar/Qentem-Engine), allowing JavaScript applications to render templates using structured JSON data with minimal overhead.

Unlike JavaScript template engines that rely on dynamic evaluation, JQen parses and renders templates through a controlled C++ engine, improving performance and consistency.

---

## Features

- Fast template rendering written in C++ and compiled to WebAssembly.
- Low memory footprint.
- Safe template evaluation without `eval()` or arbitrary code execution.
- Automatic HTML escaping for variable output.
- Raw output support when escaping is not needed.
- Nested loops with grouping and sorting support.
- Conditional rendering with nested and inline conditions.
- Built-in arithmetic operations through math tags.
- JSON-based rendering input.
- Consistent behavior across platforms through the shared Qentem Engine core.

---

## Quick Start

1. Download `JQen.tar.gz` from [JQen Releases](https://github.com/HaniAmmar/JQen/releases) and extract it. It contains `JQen.js` and `JQen.wasm`, which must stay in the same folder. You can also [build them yourself](#build-wasm).

2. Serve that folder over HTTP. Browsers do not load WebAssembly from `file://`:

   ```shell
   python3 -m http.server
   ```

3. Load `JQen.js` with `defer`, then call `LoadJQenRender()` once the page has loaded:

   ```html
   <div id="container"></div>
   <script src="JQen.js" defer></script>
   <script>
       document.addEventListener("DOMContentLoaded", () => {
           LoadJQenRender().then((JQenRender) => {
               document.getElementById("container").innerHTML =
                   JQenRender("<div>{var:name}</div>", '{"name":"JQen"}');
           });
       });
   </script>
   ```

A deferred script has run by the time `DOMContentLoaded` fires, which is why every example waits for it. `LoadJQenRender()` starts the WebAssembly module and returns a promise for the render function. Call it once and reuse the function. The template and the data are both strings, and the data must be JSON.

---

## Usage

Each example is followed by the HTML that `JQenRender` returns, with blank lines removed for readability.

### Live Testing

JQen templates can be tested live at [JQen Tool](https://haniammar.github.io/JQen-Tool).

---

### Variable

Insert variables into your template using `{var:...}` syntax:

```js
const template = `
<div>{var:v1}</div>
<div>{var:sub-list1[sv1]}</div>
<div>{var:sub-list2[0]}</div>
`;

const data = '{"v1":"Qentem","sub-list1":{"sv1":"JQen"},"sub-list2":[77]}';

document.addEventListener("DOMContentLoaded", () => {
    LoadJQenRender().then((JQenRender) => {
        // JQenRender(template, data, name) returns the rendered HTML as a string,
        // which we insert into the container element.
        //
        // name is optional. When you pass one, the parsed template is cached
        // under that name and reused by later renders with the same name
        // (roughly 2x faster in our measurements, see Template Caching below)
        //   - The data can be different on every render. Only the parsed template
        //     is cached, never the output.
        //   - Never change the template text under an existing name. The cached
        //     tags no longer match, and the result is garbled output or a
        //     "memory access out of bounds" error.
        //   - Use a small, fixed set of names. Cached entries are never evicted.
        //   - The cache lives in memory for the current page load only.
        //
        // This page renders once, so the name only shows the option.
        // For a one-off render, leave it out: JQenRender(template, data)
        document.getElementById("container").innerHTML =
            JQenRender(template, data, "Variable Example");
    });
});
```

Output:

```html
<div>Qentem</div>
<div>JQen</div>
<div>77</div>
```

<!-- TODO: link the benchmark behind the 3.5x figure, or say what it compares. -->

---

### Math

Evaluate arithmetic expressions in your template:

```js
const template = `
<div>0.1+0.2 is: {math: 0.1  +   0.2 }</div>
<div>{var:one}+{var:four}*{var:two}+{var:one} = {math:{var:one}+{var:four}*{var:two}+{var:one}}; (1+8+1)</div>
<div>6^2 = {math:6^2}</div>
<div>{var:one}+{var:three} = {math:{var:one}+{var:three}}</div>
<div>9 % 5 = {math:9 % 5}</div>
`;

const data = '{"one":1,"two":2,"three":3,"four":4}';

document.addEventListener("DOMContentLoaded", () => {
    LoadJQenRender().then((JQenRender) => {
        document.getElementById("container").innerHTML =
            JQenRender(template, data, "Math Example");
    });
});
```

Output:

```html
<div>0.1+0.2 is: 0.3</div>
<div>1+4*2+1 = 10; (1+8+1)</div>
<div>6^2 = 36</div>
<div>1+3 = 4</div>
<div>9 % 5 = 4</div>
```

---

### Inline If

Add conditional logic directly within templates:

```js
const template = `
<div>{if case="{var:one} + {var:two} >= {var:three}" true="3" false="not three"}</div>
<div>{if case="{var:one}" true="{var:one}" false="not one"}</div>
{if case="{var:name} == Qentem" true="<div>Qentem!</div>"}
`;

const data = '{"one":"1","two":"2","three":"3","name":"Qentem"}';

document.addEventListener("DOMContentLoaded", () => {
    LoadJQenRender().then((JQenRender) => {
        document.getElementById("container").innerHTML =
            JQenRender(template, data, "Inline If Example");
    });
});
```

Output:

```html
<div>3</div>
<div>1</div>
<div>Qentem!</div>
```

---

### Loop

Render arrays and objects using loops:

```js
const template = `
<loop set="object" value="item">
    <div>{var:item[var1]} {var:item[var2]} {var:item[var3]} {var:item[var4]}</div>
</loop>
<br />
<loop set="array" value="item">
    <div>{var:item[0]} {var:item[1]} {var:item[2]} {var:item[3]}</div>
</loop>
`;

const data = `
{
    "object": [
        {
            "var1": "value1",
            "var2": "value2",
            "var3": "value3",
            "var4": "value4"
        },
        {
            "var1": "value5",
            "var2": "value6",
            "var3": "value7",
            "var4": "value8"
        }
    ],
    "array": [
        [
            "value10",
            "value20",
            "value30",
            "value40"
        ],
        [
            "value100",
            "value200",
            "value300",
            "value400"
        ]
    ]
}`;

document.addEventListener("DOMContentLoaded", () => {
    LoadJQenRender().then((JQenRender) => {
        document.getElementById("container").innerHTML =
            JQenRender(template, data, "Loop Example");
    });
});
```

Output:

```html
    <div>value1 value2 value3 value4</div>
    <div>value5 value6 value7 value8</div>
<br />
    <div>value10 value20 value30 value40</div>
    <div>value100 value200 value300 value400</div>
```

Grouping and sorting are covered in the [template reference](#reference).

---

### If Condition

Use full conditional blocks for complex logic:

```js
const template = `
<if case="{var:0} == 0">
<div>Zero!</div>
</if>

<if case="{var:1} == 0">
Zero!
<else />
<div>Not {var:0} but {var:1}.</div>
</if>

<if case="{var:2} == 0">
Zero!
<elseif case="{var:2} == 2" />
<div>Two!</div>
<else />
Not zero or one.
</if>

<if case="{var:2} == 0">
Zero!
<elseif case="{var:2} == 5" />
Two!
<elseif case="{var:3} == 3" />
<div>{var:3}</div>
<else />
Not zero or one or two.
</if>`;

const data = "[0,1,2,3]";

document.addEventListener("DOMContentLoaded", () => {
    LoadJQenRender().then((JQenRender) => {
        document.getElementById("container").innerHTML =
            JQenRender(template, data, "If Example");
    });
});
```

Output:

```html
<div>Zero!</div>
<div>Not 0 but 1.</div>
<div>Two!</div>
<div>3</div>
```
---

## Template Caching

Pass a name as the third argument and JQen caches the parsed template under that name. Later renders with the same name skip the parsing step.

```js
JQenRender(template, data, "Students Example");
```

- **The data can change on every render.** Only the parsed template is cached, never the output.
- **A name must always map to the same template text.** Reusing a name with different text produces garbled output or a `memory access out of bounds` error.
- **Use a small, fixed set of names.** Cached entries are never evicted.
- **The cache lives in memory for the current page load only.** A refresh starts empty.
- **For a one-off render, leave the name out:** `JQenRender(template, data)`.

### Performance

Caching saves the template parsing step. The JSON data is still parsed and the output is still rendered on every call, so the gain depends on how heavy the template is compared to the data.

| Template | Renders | Uncached | Cached | Speedup |
| --- | --- | --- | --- | --- |
| Students example (nested loops, `if`/`elseif`) | 20,000 | 578 ms | 324 ms | 1.8x |
| 60 `<if>` blocks (4.8 KB template, small data) | 5,000 | 393 ms | 174 ms | 2.3x |

Measured with the 2.7.5 build under Node.js 22. Browsers and hardware differ:

```js
LoadJQenRender().then((JQenRender) => {
    const runs = 5000;

    const time = (name) => {
        const start = performance.now();
        for (let i = 0; i < runs; i++) {
            JQenRender(template, data, name);
        }
        return performance.now() - start;
    };

    JQenRender(template, data, "bench"); // fill the cache first
    const uncached = time();
    const cached = time("bench");

    console.log(`uncached: ${uncached.toFixed(0)} ms, cached: ${cached.toFixed(0)} ms`);
});
```

---

## Escaping and Security

- **Data is escaped.** Variable output is HTML-escaped by default, so values from your JSON cannot inject markup. Use `{raw:...}` when you need unescaped output, and only with data you trust.
- **The template is not escaped.** Whatever you write in a template reaches `innerHTML` as-is. Never build a template from user input.
- **No code execution.** Templates are parsed and rendered by the C++ engine, with no `eval()` involved.

With `{"x":"<b>\"hi\"</b> & 'yo'"}` as the data:

```js
const template = `
<p>{var:x}</p>
<p>{raw:x}</p>
`;
```

Output:

```html
<p>&lt;b&gt;&quot;hi&quot;&lt;/b&gt; &amp; &apos;yo&apos;</p>
<p><b>"hi"</b> & 'yo'</p>
```

---

## Page Example

A complete HTML page using JQen. Data is passed as a JSON string, so a JavaScript object goes through `JSON.stringify` first:

```html
<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>JQen Page Example</title>
</head>

<body>
    <div id="container"></div>
    <script src="JQen.js" defer></script>
    <script>
        const template = `<h2>Students' list:</h2>
        <loop value="department_val">
            <h3>Major: {var:department_val[major]}</h3>
            <ul>
            <loop set="department_val[students]" value="student_val">
                <li>
                    <span>Name: {var:student_val[Name]}</span>
                    <span>
                        GPA: {var:student_val[GPA]}
                        <if case="{var:student_val[GPA]} < 2.5"> (Inform adviser!)
                        <elseif case="{var:student_val[GPA]} >= 3.5" /> (President's List!)
                        <elseif case="{var:student_val[GPA]} >= 3.0" /> (Dean's List!)
                        </if>
                    </span>
                </li>
            </loop>
            </ul>
        </loop>`;

        const data = [
            {
                'major': 'Computer Science',
                'students': [
                    { 'Name': 'Student1', 'GPA': 3.2 },
                    { 'Name': 'Student2', 'GPA': 3.8 },
                    { 'Name': 'Student3', 'GPA': 2.8 }
                ]
            },
            {
                'major': 'Math',
                'students': [
                    { 'Name': 'Student4', 'GPA': 3.0 },
                    { 'Name': 'Student5', 'GPA': 2.5 },
                    { 'Name': 'Student6', 'GPA': 2.4 }
                ]
            }
        ];

        document.addEventListener("DOMContentLoaded", () => {
            LoadJQenRender().then((JQenRender) => {
                document.getElementById("container").innerHTML =
                    JQenRender(template, JSON.stringify(data), "Students Example");
            });
        });
    </script>
</body>

</html>
```

---

## Reference

Full template syntax: [Qentem-Engine/Template.md](https://github.com/HaniAmmar/Qentem-Engine/blob/main/Documentation/Template.md)

---

## Build WASM

1. **Install [Emscripten](https://emscripten.org/docs/getting_started/downloads.html)**

2. **Build:**

   ```shell
   git submodule update --init
   mkdir -p Build
   em++ -std=c++17 -Oz --closure 1 -flto=auto -fno-rtti -fno-exceptions \
     -s ALLOW_MEMORY_GROWTH=1 \
     -s FILESYSTEM=0 \
     -s MODULARIZE=1 \
     -s EXPORT_NAME="JQenModule" \
     -s EXPORTED_FUNCTIONS="['_JQenRender']" \
     -s EXPORTED_RUNTIME_METHODS="['cwrap','lengthBytesUTF8']" \
     --extern-post-js ./Source/JQenPost.js \
     -I ./qentem/Include \
     -o Build/JQen.js \
     ./Source/QLib.cpp
   ```

The build produces `Build/JQen.js` and `Build/JQen.wasm`. Keep the two files together.

Prebuilt files are on the [JQen Releases](https://github.com/HaniAmmar/JQen/releases) page.

---

## Test

1. **Install [Emscripten](https://emscripten.org/docs/getting_started/downloads.html)**

2. **Build:**

   ```shell
   git submodule update --init
   mkdir -p Build
   em++ -std=c++17 -Os --closure 1 -flto=auto -fno-exceptions -D JQEN_ENABLE_TESTS \
     -s ALLOW_MEMORY_GROWTH=1 \
     -s FILESYSTEM=0 \
     -s MODULARIZE=1 \
     -s EXPORT_NAME="JQenModule" \
     -s EXPORTED_FUNCTIONS="['_JQenRender', '_JQenRunTests']" \
     -s EXPORTED_RUNTIME_METHODS="['cwrap','lengthBytesUTF8']" \
     --extern-post-js ./Source/JQenPost.js \
     -I ./qentem/Include \
     -I ./qentem/Tests \
     -o Build/JQen.js \
     ./Source/QLib.cpp
   ```

3. **Run the tests:** serve the folder that contains [Examples/test.html](https://github.com/HaniAmmar/JQen/blob/main/Examples/test.html) and the built `JQen.js` and `JQen.wasm`, then open `test.html` in a browser. The page loads over HTTP, not `file://`.

---

## License

See the [LICENSE](LICENSE) file for details.
