### ⚙️ Typescript API Adjustments

* Element specs accept HTML data attributes, e.g. `div({'data-id': id})`, as JSX does. Hoist
  declares a `data-*` index signature on React's `HTMLAttributes` and `SVGAttributes`. A spec with a
  computed key of union type, such as `{[dim]: size}`, now fails to type-check if any of its values
  is not a string, number or boolean. Use a conditional spread instead.
