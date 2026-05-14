import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const contractPath = join(process.cwd(), 'contracts', 'consensus_watch_registry.py');

describe('ConsensusWatchRegistry contract validation', () => {
  it('validates canonicalized watched contract addresses before storing or comparing', () => {
    const source = readFileSync(contractPath, 'utf8');

    expect(source).toContain('def _validate_contract_address(self, contract_address: str) -> None:');
    expect(source).toContain('raise UserError("Invalid contract address")');
    expect(source).toMatch(/def add_watched_contract[\s\S]*normalized = self\._canonicalize_address\(contract_address\)[\s\S]*self\._validate_contract_address\(normalized\)[\s\S]*watched_contracts\.append\(normalized\)[\s\S]*self\.watched_contracts = ","\.join\(watched_contracts\)/);
    expect(source).toMatch(/def remove_watched_contract[\s\S]*normalized = self\._canonicalize_address\(contract_address\)[\s\S]*self\._validate_contract_address\(normalized\)[\s\S]*for watched_address in self\._watched_contract_list\(\):/);
  });
});
