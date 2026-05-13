# { "Depends": "py-genlayer:test" }
from genlayer import *
from genlayer.gl.vm import UserError


class ConsensusWatchRegistry(gl.Contract):
    owner: Address
    project_name: str
    dashboard_url: str

    def __init__(self, project_name: str = "GenLayer Consensus Watch", dashboard_url: str = "local"):
        self.owner = gl.message.sender_address
        self.project_name = project_name
        self.dashboard_url = dashboard_url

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

    @gl.public.write
    def set_dashboard_url(self, dashboard_url: str) -> None:
        if gl.message.sender_address != self.owner:
            raise UserError("Only the owner can update the dashboard URL")
        self.dashboard_url = dashboard_url
