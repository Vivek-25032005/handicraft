const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, '..', 'node_modules', 'lodash-id', 'src', 'index.js');

if (fs.existsSync(targetFile)) {
    let content = fs.readFileSync(targetFile, 'utf8');
    const targetContent = "return doc[self.__id()].toString() === id.toString()";
    const replacementContent = "return doc[self.__id()] !== null && doc[self.__id()] !== undefined && id !== null && id !== undefined && doc[self.__id()].toString() === id.toString()";
    
    if (content.includes(targetContent)) {
        content = content.replace(targetContent, replacementContent);
        fs.writeFileSync(targetFile, content, 'utf8');
        console.log('Successfully patched lodash-id for json-server!');
    } else if (content.includes(replacementContent)) {
        console.log('lodash-id is already patched.');
    } else {
        console.warn('Could not find the target line to patch in lodash-id.');
    }
} else {
    console.warn('lodash-id file not found at:', targetFile);
}
