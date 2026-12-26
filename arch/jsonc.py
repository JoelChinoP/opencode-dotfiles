#!/usr/bin/env python3
"""JSONC para install.sh y verify.sh; `python -I arch/jsonc.py` ejecuta su autocomprobación."""
import json
import sys


def loads(text):
    """Analiza JSON con comentarios y comas finales sin alterar las cadenas."""
    out, i, size = [], 0, len(text)
    while i < size:
        char = text[i]
        if char == '"':
            end = i + 1
            while end < size and text[end] != '"':
                end += 2 if text[end] == "\\" else 1
            out.append(text[i:end + 1])  # Una cadena es un único elemento opaco.
            i = end + 1
        elif text.startswith("//", i):
            while i < size and text[i] not in "\r\n":
                i += 1
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            if end < 0:
                raise ValueError("Comentario JSONC sin cerrar")
            out.append(" ")
            i = end + 2
        else:
            if char in "}]":
                comma = len(out) - 1
                while comma >= 0 and out[comma].isspace():
                    comma -= 1
                if comma >= 0 and out[comma] == ",":
                    value = comma - 1
                    while value >= 0 and out[value].isspace():
                        value -= 1
                    # `[,]` y `[1,,]` siguen siendo errores.
                    if value >= 0 and out[value] not in ("[", "{", ","):
                        del out[comma]
            out.append(char)
            i += 1
    return json.loads("".join(out))


if __name__ == "__main__":
    if sys.argv[1:] == ["--template"]:
        from pathlib import Path
        template = Path(__file__).resolve().parent.parent / "templates/opencode.jsonc"
        print(json.dumps(loads(template.read_text()), allow_nan=False))
        sys.exit(0)
    sample = r'''// cabecera
    {
      "url": "https://example.test/a,}", /* bloque
      de varias líneas */
      "text": "a // b /* c */ \" ,] \\",
      "list": [1, 2, // dos
      ],
      "empty": [], "nested": {"a": {},},
    }'''
    assert loads(sample) == {
        "url": "https://example.test/a,}", "text": 'a // b /* c */ " ,] \\',
        "list": [1, 2], "empty": [], "nested": {"a": {}},
    }
    for invalid in ("[,]", "[1,,]", "{,}", '{"a": 1 /* sin cerrar', '{"a": "sin cerrar}', "{} x"):
        try:
            loads(invalid)
        except ValueError:
            continue
        raise AssertionError(invalid)
    print("OK: JSONC")
