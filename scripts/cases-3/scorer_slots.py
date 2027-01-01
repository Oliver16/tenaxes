"""The seven rows of the ownership grid (card W-owners): kind of owner -> slot. Change a row's slot here only."""

OWNERS = {
    'investor': 'EC-01/Common/1',
    'working': 'EC-01/Common/2',
    'worker_coop': 'EC-01/Common/3',
    'public': 'EC-01/Common/4',
    'community': 'EC-01/Common/5',
    'consumer_coop': 'NEW/owners-customers',
    'common': 'NEW/owners-common',
}
ALLOWED, BANNED, GLAD = ('allow_not', 'allow', 'glad'), ('ban',), ('glad',)
