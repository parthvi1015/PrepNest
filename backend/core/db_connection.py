"""
MongoEngine connection setup.
Connection is initiated in settings.py at startup.
This module exposes helpers for accessing the connection alias.
"""
import mongoengine


def get_db():
    """Return the MongoEngine connection for the default alias."""
    return mongoengine.connection.get_db(alias='default')
