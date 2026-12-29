module.exports = function (grunt) {
    grunt.initConfig({
        nunjucks: {
            precompile: {
                baseDir: 'templates/shared/',
                src: 'templates/shared/*',
                dest: 'static/js/templates.js',
                options: {
//                    env: require('./nunjucks-environment'),
                    name: function (filename) {
                        return 'macros';
                    }
                }
            }
        }
    });
    grunt.loadNpmTasks('grunt-nunjucks');

    grunt.registerTask('compile', ['nunjucks']);
};
