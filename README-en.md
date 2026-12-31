# entryjs 
entryjs is an HTML5-based block coding library developed by entry.
If you access the [Entry](https://playentry.org) site, you can check the block coding environment using entryjs.

## get started
entryjs uses several open source libraries to handle HTML Canvas, audio, and vector images.
After these libraries are loaded in the web project, entryjs should be loaded.

### 3rd party library
 * [jQuery](http://jquery.com/download/) - 1.9.1
 * [jquery-ui](https://github.com/jquery/jquery-ui) - 1.10.4
 * [CreateJS](http://createjs.com/downloads)
   * EaselJS - 0.8.0
   * PreloadJS - 0.6.0
   * SoundJS - 0.6.0
 * [Lodash](https://lodash.com/docs) - 4.18.1
 * [Velocity](https://github.com/julianshapiro/velocity) - 1.2.3
 * [CodeMirror](https://codemirror.net/5/) - 5.65.21
 * [Fuzzy](https://github.com/mattyork/fuzzy)
 * [socket.io-client](https://github.com/socketio/socket.io)
 * [React](https://react.dev), ReactDOM - 18.3.1
 * [PixiJS](https://pixijs.com) - 4.8.5 (only when the `useWebGL` option is used)
 * [EntryTool](https://github.com/entrylabs/entry-tool) - entry version
 * entry-paint - entry version (paint editor)
 * entry-lms, sound-editor, legacy-video - entry version

Versions follow what the [Entry](https://playentry.org) site and `example/example.ejs` load.

###  JavaScript library

The full working list and order is in `example/example.ejs`.

```html
<!-- language -->
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/lang/en.js"></script>

<!-- 3rd party libraries -->
<script type="text/javascript" src="${LIBDIR}/PreloadJS/lib/preloadjs-0.6.0.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/EaselJS/lib/easeljs-0.8.0.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/SoundJS/lib/soundjs-0.6.0.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/SoundJS/lib/flashaudioplugin-0.6.0.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/lodash/lodash.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/jquery/jquery.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/jquery-ui/jquery-ui.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/velocity/velocity.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/lib/codemirror.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/addon/hint/show-hint.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/addon/lint/lint.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/addon/selection/active-line.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/mode/javascript/javascript.js"></script>
<script type="text/javascript" src="${LIBDIR}/codemirror/addon/hint/javascript-hint.js"></script>
<script type="text/javascript" src="${LIBDIR}/fuzzy/lib/fuzzy.js"></script>
<script type="text/javascript" src="${LIBDIR}/socket.io-client/socket.io.js"></script>
<script type="text/javascript" src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
<script type="text/javascript" src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-lms/dist/assets/app.js"></script>

<!-- code served by playentry -->
<script type="text/javascript" src="https://playentry.org/js/jshint.js"></script>
<script type="text/javascript" src="https://playentry.org/js/ws/python.js"></script>

<!-- libraries included in entryjs -->
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/filbert.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/CanvasInput.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/ndgmr.Collision.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/handle.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/bignumber.min.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-js/extern/util/static.js"></script>

<!-- entry tools -->
<script type="text/javascript" src="${LIBDIR}/entry-tool/dist/entry-tool.js"></script>
<script type="text/javascript" src="${LIBDIR}/entry-paint/dist/static/js/entry-paint.js"></script>
<script type="text/javascript" src="https://entry-cdn.pstatic.net/external/sound/sound-editor.js"></script>
<script type="text/javascript" src="https://entry-cdn.pstatic.net/module/legacy-video/index.js"></script>

<!-- entryjs -->
<script type="text/javascript" src="${LIBDIR}/entry-js/dist/entry.min.js"></script>
```

`entry.min.js` loads hardware blocks, AI learning modules, etc. on demand. These files (`*.js`, `*.wasm` in `dist/`) are looked up in the same folder as `entry.min.js`. If they are served from another path, set it before loading entryjs.

```javascript
window.PUBLIC_PATH_FOR_ENTRYJS = '/lib/entry-js/dist/';
```

###  entryjs stylesheet
Basic styles related to block design are defined.
```html
<link rel="stylesheet" href="${LIBDIR}/entry-js/dist/entry.css" />
<link rel="stylesheet" href="${LIBDIR}/entry-tool/dist/entry-tool.css" />
<link rel="stylesheet" href="${LIBDIR}/entry-lms/dist/assets/app.css" />
```

### Entry Initialization (Inject Options)

Once you have loaded the necessary libraries and entryjs, you can inject the entryjs workspace using Javascript at a specific location in the current DOM.

 * Entry.init(domElement, initOptions);
    ```html
       <div id="workspace"></div>
    ```

    ```javascript
       var workspace = document.getElementById("workspace");
       var initOptions = {
        type: 'workspace',
        libDir: '/lib',
        fonts: [{
          name: '나눔고딕',
          family: 'Nanum Gothic',
          url: '/css/nanumgothic.css'
        }]
       };
       Entry.init(workspace, initOptions);
    ```
 * domElement : The DOM node into which the entry will be injected.
 * initOptions : Option value of entryjs workspace.
   
### initOptions
 All options except `type` are optional. Options are Boolean unless noted, and the value in parentheses is the default.

 * Required
   - type: Workspace type. (workspace: creation environment, minimize: viewing environment)

 * Paths
   - libDir: Third-party library location. ('/lib')
   - entryDir: entryjs location under libDir. Images are looked up in `${libDir}${entryDir}/images/`. ('/@entrylabs/entry')
   - fonts: Web font information (empty array)

 * choice
   - projectsaveable: Whether the project can be saved (true)
   - objectaddable: Whether objects can be added (true)
   - objectEditable: Whether the object can be modified (true). Setting this value to false also sets objectAddable to false.
   - objectdeletable: Whether the object can be deleted (true)
   - soundeditable: Whether sound can be modified (true)
   - pictureeditable: Whether the shape can be modified (true)
   - sceneEditable: Whether the scene can be modified (true)
   - functionEnable: Whether the function is available (true)
   - messageEnable: signal available (true)
   - variableEnable: Whether the variable is available (true)
   - listEnable: list available (true)
   - hardwareEnable: Hardware availability (true)
   - aiLearningEnable: Whether AI model training is available (true)
   - exportObjectEnable: Whether objects can be exported (true)
   - blockSaveImageEnable: Whether blocks can be saved as images (true)
   - fullScreenEnable: Whether full screen is available (true)
   - backpackDisable: Disable the backpack (false)
   - readOnly: Read only (false). When true, sound and scene editing and adding objects are blocked.
   - isForLecture: Lecture project or not (false)
   - textCodingEnable: Whether entry python is available (false)
   - isStartOnLoaded: Whether to run the project as soon as it is loaded in the viewing environment (false)
   - useWebGL: Whether to use the WebGL (PixiJS) renderer (false). PixiJS must be loaded first.
   - paintMode: Paint editor type. String ('entry-paint')
   - modalContainer: DOM node to attach modals to (document.body)

 * Web font information 정보
    You can add one or more arrays of fonts to be used in the entry textbox and paint.
    ```javascript
      [{
        name: 'Font name to display on screen',
        family: 'font-family name',
        url: 'Font definition file path'
      }]
    ```
    
    ```javascript
    // 예시
    [{
      name: 'Nanum Gothic',
      family: 'Nanum Gothic',
      url: '/css/nanumgothic.css'
    },
    {
      name: 'Nanum handwriting',
      family: 'Nanum Pen Script',
      url: '/css/nanumpenscript.css'
    }]
    ```
   Free Korean web fonts can be downloaded from https://fonts.google.com.

### Block execution speed options

Compilers that speed up block execution are on by default. Block execution order and results are the same as the original interpreter, and a script that cannot be compiled identically falls back to the original interpreter automatically. Set the values below to `false` to turn them off. Set them before running a project.

| Option | Default | Description |
| --- | --- | --- |
| `Entry.useBlockCompiler` | on | Compiles value blocks (calculation, comparison, variable value, etc.) into JS functions. |
| `Entry.useTurboCompiler` | on | Compiles a script (from its event block to the end) into a single generator function. |
| `Entry.turboFastCollision` | off | Experimental. Checks wall collision with rectangles instead of pixels. Results may differ slightly for rotated objects. |
| `Entry.turboFastMath` | off | Experimental. Calculates with JS floating point numbers. Decimal rounding errors may occur. |

```javascript
Entry.useTurboCompiler = false; // turn the script compiler off
Entry.turboDebug = function(error) {
    console.log(error.message); // why a script was not compiled
};
```

 * It uses `new Function`. If CSP blocks it, the script compiler turns itself off and the original interpreter runs.
 * A run is not compiled when something listens to the `blockExecute` event or when a block execution check block exists.
 * See the header comments of `src/playground/turboCompiler.js` and `src/playground/blockCompiler.js` for details.

### Entry.playground.setBlockMenu();
 Block menu reset
    
### Entry.loadProject(project);
 Load project. If the project argument is omitted, the default project is returned..

### event. (Event description)
 * event listening
 ```javascript
 Entry.addEventListener(eventName, function);
 ```
  - eventName: The name of the custom event you want to catch
  - function: Function to be executed when the corresponding custom event occurs

 * event dispatch
 ```javascript
 Entry.dispatchEvent(eventName,params);
 ```
  - eventName: The name of the event you want to trigger
  - params: Parameters to be passed to the callback function listening for events

 * representative event
  - run
  - stop

 * user interaction
  - keyPressed
  - keyUpped
  - canvasClick
  - canvasClickCanceled
  - entityClick
  - entityClickCanceled
  - stageMouseMove
  - stageMouseOut

 * screen
  - windowResized

### Entry.toast
* Display notification messages at the bottom of the workspace
 - Entry.toast.warning(title, message, isNotAutoDispose); // caution
 - Entry.toast.success(title, message, isNotAutoDispose); // success
 - Entry.toast.alert(title, message, isNotAutoDispose); // warning
 - Pass true as isNotAutoDispose to keep the message from disappearing automatically.

### Block shape definition and running script.
```
${entryjs}/src/playground/blocks/**/*
```

### block shape definition

Please refer to [EntryDocs - Write block specification](https://entrylabs.github.io/docs/guide/entryjs/2016-05-22-add_new_blocks.html).

### Project Schema

### save
   :You can save essential information in JSON format using the Entry function below.
     A saved project can be reloaded using Entry.loadProject(project) .
    
```javascript
    var project = Entry.exportProject();
```

### detailed schema
 
```javascript
/**
 * MongoDB schema example.
 */
var ProjectSchema = new Schema({
    speed: { // Execution frames per second
        type: Number,
        default: 60
    },
    objects: [ // object list
        {
            id: String, // Object ID. Unique.
            name: String, // The object (or textbox title) name.
            text: String, // text box content. (If objectType is textBox)
            order: Number, // TODO
            objectType: String, // object type. (sprite, textBox)
            scene: String, // Scene ID. Unique.
            active: { // whether the object is active
                type: Boolean,
                default: true
            },
            lock: { // object lock
                type: Boolean,
                default: false
            },
            rotateMethod: String, // rotation method (free, vertical, none)
            entity: { // entity information
                rotation: Number, // rotation
                direction: Number, // direction
                x: Number, // x coordinate
                y: Number, // y coordinate
                regX: Number, // horizontal center point
                regY: Number, // vertical center point
                scaleX: Number, // horizontal scale
                scaleY: Number, // vertical scale
                width: Number, // area
                height: Number, // height
                imageIndex: Number, // TODO
                visible: Boolean, // screen display
                colour: String, // text box font color 
                font: String, // text box font
                bgColor: String, // text box background color
                textAlign: Number, // textbox alignment
                lineBreak: Boolean, // Whether text box line breaks
                underLine: Boolean, // text box
                strike: Boolean // text box underline
            },
            script: String, // block script
            sprite: { // sprite information
                name: String, // sprite name
                pictures: [{ // shape list
                    id: String, // Shape ID. Unique/
                    name: String, // shape name
                    fileurl: String, // shape image
                    dimension: { // shape size
                        width: Number,
                        height: Number,
                        scaleX: Number,
                        scaleY: Number
                    },
                    scale: { // Magnification, reduction ratio (based on 100%)
                        type: Number,
                        default: 100
                    }
                }],
                sounds: [{ // list of sounds
                    id: String, // Sound ID. Unique.
                    name: String, // name
                    fileurl: String, // Sound file URL
                    duration: Number // play time. (in seconds)
                }]
            },
            selectedPictureId: String, // ID of the currently active shape
            selectedSoundId: String // ID of currently active sound

        }
    ],
    variables: [ // project variable
        {
            name: String, // variable name
            variableType: String, // variable type. (General variable: variable, timer: timer, answer: answer, slide: slide, list: list)
            id: String, // variable ID. Unique.
            value: String, // variable value
            minValue: Number, // minimum
            maxValue: Number, // max value
            visible: Boolean, // visibility on canvas
            x: Number, // Converse position x coordinate
            y: Number, // canvas position y-coordinate
            width: Number, // width
            height: Number, // height
            isCloud: { // Shared variable or not
                type: Boolean,
                default: false
            },
            object: { // If it is a local variable, the ID of the object it refers to
                type: String,
                default: null
            },
            array: [{ // A list of values if the variable type is list
                data: String //  value data
            }]
        }
    ],
    messages: [ // signal list
        {
            name: String, // signal name
            id: String // Signal ID. Unique.
        }
    ],
    functions: [ // function list
        {
            id: String, // function ID. Unique.
            block: String, // function block information
            content: String, // function execution information
                id: String,
                name: String
            }]
        }
    ],
    scenes: { // scene information
        type: [ // scene list
            {
                name: String, // scene name
                id: String // Scene ID. Unique.
            }
        ]
    },
});
```

### Sprite, Picture, Sound schema

### Sprites
```javascript
            var SpriteSchema = new Schema({
                name: String, // sprite name
                pictures: [{ // shape list
                    name: String, // shape name
                    fileurl: String, // shape image
                    dimension: { // shape size
                        width: Number,
                        height: Number
                    }
                }],
                sounds: [{ // list of sounds
                    name: String, // name
                    fileurl: String, // Sound file URL
                    duration: Number // play time. (in seconds)
                }]
            })
```

#### Pictures
```javascript
	var PictureSchema = new Schema({
                    name: String, // shape name
                    fileurl: String, // shape image
                    dimension: { // shape size
                        width: Number,
                        height: Number
                    }
	})
```

#### Sounds
```javascript
	var SoundSchema = new Schema({
                    name: String, // name
                    fileurl: String, // Sound file URL
                    duration: Number // play time. (in seconds)
	})
```


## Development

Node.js 22.15 or later and pnpm 11 or later are required.

```bash
pnpm install
pnpm serve        # dev server (http://127.0.0.1:8080, example/example.ejs)
pnpm serve:webgl  # dev server with the WebGL renderer
pnpm serve:mini   # viewing environment (example/example_mini.ejs)
pnpm test         # jest tests
pnpm lint         # eslint
pnpm prod         # production build (dist/entry.min.js)
```

## Copyright and License

EntryJS Copyright (c) 2015 Entry Labs.

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License.  You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.
