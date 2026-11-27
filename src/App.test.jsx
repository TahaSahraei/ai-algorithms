import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App.jsx';

describe('initial application', () => {
  it('renders the seven algorithms, graph controls, and default preset', () => {
    const html = renderToStaticMarkup(React.createElement(App));
    expect(html).toContain('Search Lab</span>');
    expect(html).toContain('Built by Taha Sahraei');
    expect(html.match(/class="algo-btn /g)).toHaveLength(7);
    expect(html).toContain('Simple Graph');
    expect(html).toContain('Run Algorithm');
    expect(html).toContain('Loading 3D graph');
  });
});
