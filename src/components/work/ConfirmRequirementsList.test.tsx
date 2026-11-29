import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ConfirmRequirementsList from './ConfirmRequirementsList';
import type { ConfirmRequirement } from '../../utils/confirmRequirements';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_k: string, defaultValue?: string, options?: any) => {
      let text = defaultValue || _k;
      if (options) {
        Object.keys(options).forEach((k) => {
          text = text.replace(`{{${k}}}`, options[k]);
        });
      }
      return text;
    },
    i18n: { language: 'pt' },
  }),
}));

describe('ConfirmRequirementsList', () => {
  it('renders requester approval requirement with requester name', () => {
    const requirements: ConfirmRequirement[] = [
      {
        key: 'notExecutorRequester',
        met: false,
        params: { requester: 'Carlos Eduardo' },
      },
    ];

    render(<ConfirmRequirementsList requirements={requirements} />);

    expect(screen.getByTestId('confirm-requirement-notExecutorRequester')).toBeInTheDocument();
    expect(screen.getByText(/Carlos Eduardo/)).toBeInTheDocument();
  });

  it('renders community consensus requirement', () => {
    const requirements: ConfirmRequirement[] = [
      {
        key: 'notExecutorCommunity',
        met: false,
      },
    ];

    render(<ConfirmRequirementsList requirements={requirements} />);

    expect(screen.getByTestId('confirm-requirement-notExecutorCommunity')).toBeInTheDocument();
    expect(screen.getByText(/comunidade/i)).toBeInTheDocument();
  });
});
