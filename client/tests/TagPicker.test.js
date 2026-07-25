import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import TagPicker from '@/components/TagPicker.vue';

const mountPicker = (props = {}) =>
  mount(TagPicker, {
    props: { modelValue: [], suggestions: ['philosophy', 'writing', 'research'], ...props },
  });

const lastEmit = (wrapper) => {
  const events = wrapper.emitted('update:modelValue');
  return events?.[events.length - 1][0];
};

describe('TagPicker', () => {
  it('renders a chip per tag', () => {
    const wrapper = mountPicker({ modelValue: ['philosophy', 'writing'] });

    expect(wrapper.text()).toContain('#philosophy');
    expect(wrapper.text()).toContain('#writing');
  });

  it('adds a tag on Enter', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').setValue('philosophy');
    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    expect(lastEmit(wrapper)).toEqual(['philosophy']);
  });

  it('adds a tag on comma', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').setValue('writing');
    await wrapper.get('input').trigger('keydown', { key: ',' });

    expect(lastEmit(wrapper)).toEqual(['writing']);
  });

  it('normalises casing and spaces the way the server does', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').setValue('  Deep Work  ');
    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    expect(lastEmit(wrapper)).toEqual(['deep-work']);
  });

  it('ignores a duplicate', async () => {
    const wrapper = mountPicker({ modelValue: ['philosophy'] });

    await wrapper.get('input').setValue('Philosophy');
    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('ignores an empty submission', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').setValue('   ');
    await wrapper.get('input').trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('removes a tag from its chip', async () => {
    const wrapper = mountPicker({ modelValue: ['philosophy', 'writing'] });

    await wrapper.get('button[aria-label="Remove tag philosophy"]').trigger('click');

    expect(lastEmit(wrapper)).toEqual(['writing']);
  });

  it('removes the last chip on Backspace in an empty box', async () => {
    const wrapper = mountPicker({ modelValue: ['philosophy', 'writing'] });

    await wrapper.get('input').trigger('keydown', { key: 'Backspace' });

    expect(lastEmit(wrapper)).toEqual(['philosophy']);
  });

  it('leaves chips alone when Backspace is pressed with text present', async () => {
    const wrapper = mountPicker({ modelValue: ['philosophy'] });

    await wrapper.get('input').setValue('re');
    await wrapper.get('input').trigger('keydown', { key: 'Backspace' });

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('suggests matching tags once typing starts', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').trigger('focus');
    await wrapper.get('input').setValue('r');

    expect(wrapper.findAll('li')).toHaveLength(2); // research, writing
    expect(wrapper.text()).toContain('research');
  });

  it('omits tags already attached from the suggestions', async () => {
    const wrapper = mountPicker({ modelValue: ['research'] });

    await wrapper.get('input').trigger('focus');
    await wrapper.get('input').setValue('research');

    expect(wrapper.findAll('li')).toHaveLength(0);
  });

  it('shows no suggestions before typing', async () => {
    const wrapper = mountPicker();

    await wrapper.get('input').trigger('focus');

    expect(wrapper.findAll('li')).toHaveLength(0);
  });

  it('adds a tag when a suggestion is chosen', async () => {
    const wrapper = mountPicker();
    await wrapper.get('input').trigger('focus');
    await wrapper.get('input').setValue('phil');

    await wrapper.get('li button').trigger('mousedown');

    expect(lastEmit(wrapper)).toEqual(['philosophy']);
  });
});
