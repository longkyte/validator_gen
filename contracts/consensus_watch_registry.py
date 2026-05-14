import genlayer as gl
from genlayer.types import Address, DynArray


class ConsensusWatchRegistry(gl.contract.Contract):
    owner: Address
    project_name: str
    dashboard_url: str
    watched_contracts: DynArray[str]

    def __init__(self, project_name: str = "GenLayer Consensus Watch", dashboard_url: str = "local"):
        self.owner = gl.message.sender_address
        self.project_name = project_name
        self.dashboard_url = dashboard_url
        self.watched_contracts = DynArray[str]()

    @gl.public.view
    def get_info(self) -> str:
        return self.project_name

    @gl.public.view
    def get_owner(self) -> Address:
        return self.owner

    @gl.public.view
    def get_project_name(self) -> str:
        return self.project_name

    @gl.public.view
    def get_dashboard_url(self) -> str:
        return self.dashboard_url

    @gl.public.view
    def get_watched_contracts(self) -> DynArray[str]:
        return self.watched_contracts

    @gl.public.view
    def is_watched_contract(self, contract_address: str) -> bool:
        normalized = self._canonicalize_address(contract_address)
        self._validate_contract_address(normalized)
        for watched_address in self.watched_contracts:
            if watched_address == normalized:
                return True
        return False

    @gl.public.write
    def set_dashboard_url(self, dashboard_url: str) -> None:
        self._require_owner()
        self.dashboard_url = dashboard_url

    @gl.public.write
    def add_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        normalized = self._canonicalize_address(contract_address)
        self._validate_contract_address(normalized)
        if self.is_watched_contract(normalized):
            gl.vm.UserError.immediate("Contract is already watched")
        self.watched_contracts.append(normalized)

    @gl.public.write
    def remove_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        normalized = self._canonicalize_address(contract_address)
        self._validate_contract_address(normalized)
        for index in range(len(self.watched_contracts)):
            if self.watched_contracts[index] == normalized:
                del self.watched_contracts[index]
                return
        gl.vm.UserError.immediate("Contract is not watched")

    def _canonicalize_address(self, contract_address: str) -> str:
        return contract_address.strip().lower()

    def _validate_contract_address(self, contract_address: str) -> None:
        is_valid = contract_address.startswith("0x") and len(contract_address) == 42
        if is_valid:
            for char in contract_address[2:]:
                if char not in "0123456789abcdefABCDEF":
                    is_valid = False
                    break
        if not is_valid:
            gl.vm.UserError.immediate("Invalid contract address")

    def _require_owner(self) -> None:
        if gl.message.sender_address != self.owner:
            gl.vm.UserError.immediate("Only the owner can update the registry")
