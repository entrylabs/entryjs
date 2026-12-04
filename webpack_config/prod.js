'use strict';

const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const TerserPlugin = require('terser-webpack-plugin');

module.exports = {
    entry: {
        'entry.min': './src/entry.js',
    },
    mode: 'production',
    output: {
        chunkFilename: '[name].[contenthash].js',
        filename: '[name].js',
    },
    module: {
        rules: [],
    },
    plugins: [
        new MiniCssExtractPlugin({
            filename: '[name].css',
            chunkFilename: '[name][contenthash].css',
        }),
    ],
    optimization: {
        minimize: true,
        minimizer: [
            new TerserPlugin({
                // entry.js 는 디버깅용 비압축 빌드로 남긴다. 지연 로딩 청크는 이름이
                // [name].[contenthash].js 라 .min.js 로 끝나지 않으므로 include 대신 exclude 로 고른다.
                exclude: /^entry\.js$/,
                parallel: true,
                terserOptions: {
                    // browserslist 하한(Chrome 85, Safari 14 등)이 지원하는 문법으로 압축한다.
                    ecma: 2020,
                },
            }),
        ],
    },
};
