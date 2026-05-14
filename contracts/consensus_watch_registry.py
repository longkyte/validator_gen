# { "Depends": "py-genlayer:test" }
from genlayer import *
from genlayer.gl.vm import UserError


class ConsensusWatchRegistry(gl.Contract):
    owner: Address
    project_name: str
    dashboard_url: str
    watched_contracts: str

    def __init__(self, project_name: str = "GenLayer Consensus Watch", dashboard_url: str = "local"):
        self.owner = gl.message.sender_address
        self.project_name = project_name
        self.dashboard_url = dashboard_url
        self.watched_contracts = ""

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
    def get_watched_contracts(self) -> str:
        return self.watched_contracts

    @gl.public.view
    def is_watched_contract(self, contract_address: str) -> bool:
        normalized = self._canonicalize_address(contract_address)
        self._validate_contract_address(normalized)
        for watched_address in self._watched_contract_list():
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
            raise UserError("Contract is already watched")
        watched_contracts = self._watched_contract_list()
        watched_contracts.append(normalized)
        self.watched_contracts = ",".join(watched_contracts)

    @gl.public.write
    def remove_watched_contract(self, contract_address: str) -> None:
        self._require_owner()
        normalized = self._canonicalize_address(contract_address)
        self._validate_contract_address(normalized)
        watched_contracts = []
        removed = False
        for watched_address in self._watched_contract_list():
            if watched_address == normalized:
                removed = True
            else:
                watched_contracts.append(watched_address)
        if not removed:
            raise UserError("Contract is not watched")
        self.watched_contracts = ",".join(watched_contracts)

    def _watched_contract_list(self) -> list[str]:
        if self.watched_contracts == "":
            return []
        return self.watched_contracts.split(",")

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
            raise UserError("Invalid contract address")

    def _require_owner(self) -> None:
        if gl.message.sender_address != self.owner:
            raise UserError("Only the owner can update the registry")
