// ESLint 설정 (flat config). 예전 .eslintrc / .eslintignore 를 옮긴 것이다.
// JS 는 ESLint 기본 파서(espree), TS 는 @typescript-eslint/parser 로 읽는다.

const globals = require('globals');
const tsParser = require('@typescript-eslint/parser');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

// 호스트 페이지나 extern 스크립트가 전역으로 주는 값
const entryGlobals = {
    $: 'writable',
    _: 'writable',
    arcon: 'writable',
    goog: 'writable',
    acorn: 'writable',
    createjs: 'writable',
    Entry: 'writable',
    filbert: 'writable',
    Blockly: 'writable',
    BigNumber: 'writable',
    Lang: 'writable',
    context: 'writable',
    popup: 'writable',
    WebFont: 'writable',
    CanvasInput: 'writable',
    EntryStatic: 'writable',
    EaselHandle: 'writable',
    ndgmr: 'writable',
    Ntry: 'writable',
    Snap: 'writable',
    mina: 'writable',
    Touch: 'writable',
    io: 'writable',
    LC: 'writable',
    ActiveXObject: 'writable',
    CodeMirror: 'writable',
    entrylms: 'writable',
    require: 'writable',
    module: 'writable',
    Symbol: 'writable',
    process: 'writable',
};

module.exports = [
    {
        // 업체가 관리하는 하드웨어 블록, 외부 라이브러리, 테스트는 검사하지 않는다.
        ignores: [
            'src/playground/blocks/hardware/**/*.js',
            'src/playground/blocks/hardwareLite/**/*.js',
            'extern/**',
            'test/**',
        ],
    },
    prettierRecommended,
    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
            globals: {
                ...globals.browser,
                ...globals.jquery,
                ...globals.es2015,
                ...entryGlobals,
            },
        },
        rules: {
            'prefer-const': ['warn', { destructuring: 'all' }],
            'no-var': 'warn',
            eqeqeq: 0,
            'no-const-assign': 'error',
            'no-new-object': 'warn',
            'object-shorthand': 'warn',
            'no-prototype-builtins': 'warn',
            'no-array-constructor': 'warn',
            'prefer-template': 'warn',
            'no-useless-escape': 'warn',
            'no-loop-func': 'warn',
            'no-new-func': 'warn',
            'prefer-rest-params': 'warn',
            'prefer-arrow-callback': 'warn',
            'prefer-spread': 'warn',
            'arrow-body-style': ['warn', 'as-needed'],
            'no-useless-constructor': 'warn',
            'no-dupe-class-members': 'warn',
            'no-duplicate-imports': 'warn',
            'dot-notation': 'warn',
            'no-undef': ['warn', { typeof: true }],
            'one-var': ['warn', 'never'],
            'no-multi-assign': ['warn', { ignoreNonDeclaration: true }],
            'no-case-declarations': 'warn',
            'no-nested-ternary': 'warn',
            'no-unneeded-ternary': 'warn',
            radix: 'warn',
            curly: 'warn',
            // 빈 블록은 주석으로 이유를 적는다. 빈 catch 도 같다.
            'no-empty': 'warn',
        },
    },
    {
        files: ['**/*.ts'],
        languageOptions: {
            parser: tsParser,
        },
        rules: {
            'no-unused-vars': 'off',
            'no-undef': 'off',
            'no-dupe-class-members': 'off',
            'no-useless-constructor': 'off',
        },
    },
    {
        files: ['**/*.d.ts'],
        languageOptions: {
            parser: tsParser,
        },
        rules: {
            'no-unused-vars': 'off',
            'no-undef': 'off',
            'no-var': 'off',
            'no-useless-constructor': 'off',
        },
    },
    {
        // 빌드 설정과 스크립트는 Node 에서 돈다. 예전에는 파일마다 /* eslint-env node */ 로 알렸다.
        files: [
            'eslint.config.js',
            'webpack.config.js',
            'webpack_config/**/*.js',
            'scripts/**/*.js',
        ],
        languageOptions: {
            sourceType: 'commonjs',
            globals: {
                ...globals.node,
            },
        },
    },
    {
        files: ['src/entry.js', 'src/playground/block_entry.js', 'src/util/location.js'],
        languageOptions: {
            globals: {
                ...globals.commonjs,
                global: 'readonly',
            },
        },
    },
];
