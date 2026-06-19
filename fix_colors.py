import os
import glob
import re

files = glob.glob('frontend/src/components/maintenance/*.jsx')
for f in files:
    with open(f, 'r', encoding='utf-8') as file:
        content = file.read()
    
    def replacer(match):
        tag = match.group(1)
        classes = match.group(2)
        if 'text-slate-900' not in classes:
            new_classes = classes.replace('text-sm', 'text-sm text-slate-900 font-medium')
            if 'text-slate-900' not in new_classes:
                new_classes = classes + ' text-slate-900 font-medium'
            return tag + 'className="' + new_classes + '"'
        return match.group(0)

    content = re.sub(r'(<(?:input|textarea|select)[^>]*?)className=\"([^\"]*)\"', replacer, content)
    
    with open(f, 'w', encoding='utf-8') as file:
        file.write(content)

print('Updated input colors in', len(files), 'files')
